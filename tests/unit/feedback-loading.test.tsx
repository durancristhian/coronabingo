import React, { Profiler } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { PlayerContextProvider } from '~/contexts/Player'
import { PlayersContextProvider } from '~/contexts/Players'
import { RoomContextProvider } from '~/contexts/Room'
import RoomId from '~/pages/room/[roomId]'
import RoomPlayer from '~/pages/room/[roomId]/[playerId]'
import RoomAdmin from '~/pages/room/[roomId]/admin'
import { database } from './database'
import { roomFixture, routerFixture, Translation } from './fixtures'

const pages = {
  '/room/[roomId]': RoomId,
  '/room/[roomId]/admin': RoomAdmin,
  '/room/[roomId]/[playerId]': RoomPlayer,
}
type Path = keyof typeof pages

const metadata = { fromCache: false, hasPendingWrites: false }
const person = (id: string) => ({
  exists: true,
  id,
  ref: {},
  data: () => ({ name: `Name ${id}`, tickets: '1,2' }),
  metadata,
})

beforeEach(() => {
  vi.stubGlobal('scroll', vi.fn())
  // jsdom has no layout, so it does not implement this.
  Element.prototype.scrollIntoView = vi.fn()
})

const loading = () => screen.queryByText('Loading...')
const field = () =>
  screen.queryByRole<HTMLTextAreaElement>('textbox', {
    name: 'What would you change about Coronabingo?',
  })

/** Opens room screens as the Pages Router does; each record arrives on demand. */
function openRoom(initial: Path, initialPlayer?: string) {
  const listeners = new Map<string, (value: unknown) => void>()
  const record = (target: string) => ({
    onSnapshot: (_options: unknown, next: (value: unknown) => void) => {
      listeners.set(target, next)
      return () => listeners.delete(target)
    },
  })
  database.doc.mockImplementation(target => ({
    ...record(target),
    collection: (name: string) => record(`${target}/${name}`),
  }))
  const commits: boolean[] = []
  const tree = (pathname: Path, playerId?: string) => {
    const Page = pages[pathname]
    return (
      <Translation
        router={routerFixture({ pathname, query: { roomId: 'a', playerId } })}
      >
        <RoomContextProvider>
          <PlayersContextProvider>
            <PlayerContextProvider>
              <Profiler
                id="page"
                onRender={() => commits.push(field() !== null)}
              >
                <Page />
              </Profiler>
            </PlayerContextProvider>
          </PlayersContextProvider>
        </RoomContextProvider>
      </Translation>
    )
  }
  const view = render(tree(initial, initialPlayer))
  const arrive = async (target: string, value: unknown) => {
    await waitFor(() => expect(listeners.has(target)).toBe(true))
    act(() => listeners.get(target)?.(value))
  }
  return {
    /** Whether the field was there in each update, even those replaced at once. */
    go: (path: Path, playerId?: string) => {
      commits.length = 0
      view.rerender(tree(path, playerId))
      return [...commits]
    },
    roomArrives: () =>
      arrive('a', {
        exists: true,
        id: 'a',
        ref: {},
        data: () => roomFixture({ id: 'a', code: 'code' }),
        metadata,
      }),
    peopleArrive: () =>
      arrive('a/players', { docs: [person('p'), person('q')], metadata }),
    playerArrives: (id: string) => arrive(`a/players/${id}`, person(id)),
  }
}

test.each<[Path, string | undefined]>([
  ['/room/[roomId]', undefined],
  ['/room/[roomId]/admin', undefined],
  ['/room/[roomId]/[playerId]', 'p'],
])('%s shows the comment field once it has loaded', async (path, player) => {
  const room = openRoom(path, player)
  await room.roomArrives()
  expect(loading()).toBeVisible()
  expect(field()).not.toBeInTheDocument()

  await (player ? room.playerArrives(player) : room.peopleArrive())
  expect(loading()).not.toBeInTheDocument()
  expect(field()).toBeVisible()
})

test('a screen opened again hides the field from the start until it loads', async () => {
  const room = openRoom('/room/[roomId]/[playerId]', 'p')
  await room.roomArrives()
  await room.playerArrives('p')
  room.go('/room/[roomId]')
  await room.peopleArrive()

  expect(room.go('/room/[roomId]/[playerId]', 'q')).not.toContain(true)
  expect(loading()).toBeVisible()
  await room.playerArrives('q')
  expect(field()).toBeVisible()

  expect(room.go('/room/[roomId]')).not.toContain(true)
  expect(loading()).toBeVisible()
  await room.peopleArrive()
  expect(field()).toBeVisible()
})

test('someone writing keeps the field, focus and cursor while a screen loads', async () => {
  const room = openRoom('/room/[roomId]/[playerId]', 'p')
  await room.roomArrives()
  await room.playerArrives('p')
  field()!.focus()
  fireEvent.change(field()!, { target: { value: 'More games' } })
  field()!.setSelectionRange(4, 4)

  room.go('/room/[roomId]')
  expect(loading()).toBeVisible()
  expect(field()).toHaveFocus()
  expect(field()!.selectionStart).toBe(4)
  const whileLoading = field()

  await room.peopleArrive()
  expect(loading()).not.toBeInTheDocument()
  expect(field()).toBe(whileLoading)
  expect(field()).toHaveFocus()
  expect(field()).toHaveValue('More games')
  expect(field()!.selectionStart).toBe(4)
})
