import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import Tickets from '~/components/Tickets'
import { RoomContext } from '~/contexts/Room'
import { REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { Player } from '~/interfaces/models/Player'
import ownTickets from '~/public/tickets-v2.json'
import { roomFixture, Translation } from './fixtures'

const PREFIX = 'coronabingo:unsaved-mark:'
const number = ownTickets[0].find(Boolean) as number

interface Write {
  data: unknown
  confirm: () => Promise<void>
  reject: (code?: string) => Promise<void>
}
let writes: Write[]

const update = (data: unknown) =>
  new Promise<void>((resolve, reject) => {
    writes.push({
      data,
      confirm: () => act(async () => resolve()),
      reject: code =>
        act(async () => reject(Object.assign(new Error('no'), { code }))),
    })
  })

// Each call is a new object, like each confirmed snapshot.
const snapshot = (changes: Partial<Player> = {}) =>
  (({
    id: 'player',
    tickets: '1,2',
    ref: { update },
    ...changes,
  } as unknown) as Player)

const screenOf = (player: Player, timesPlayed: number) => (
  <Translation>
    <RoomContext.Provider
      value={{
        outdated: false,
        saving: false,
        state: {
          type: REMOTE_DATA.SUCCESS,
          data: roomFixture({ timesPlayed }),
        },
        updateRoom: async () => undefined,
      }}
    >
      <Tickets player={player} version={2} />
    </RoomContext.Provider>
  </Translation>
)

const open = (player = snapshot(), timesPlayed = 1) => {
  const view = render(screenOf(player, timesPlayed))
  return {
    close: view.unmount,
    receive: (next: Player, game = timesPlayed) =>
      view.rerender(screenOf(next, game)),
  }
}

const cell = () => screen.getAllByRole('button', { name: String(number) })[0]
const isPressed = () => cell().getAttribute('aria-pressed') === 'true'
const tap = () => fireEvent.click(cell())
const kept = () =>
  Object.keys(window.localStorage).filter(key => key.startsWith(PREFIX))

beforeEach(() => {
  window.localStorage.clear()
  writes = []
})

test('a mark shows before its write is confirmed, and stays after it', async () => {
  const { receive } = open()
  tap()
  expect(isPressed()).toBe(true)
  expect(writes[0].data).toEqual({ 1: { union: number } })
  expect(kept()).toHaveLength(1)

  await writes[0].confirm()
  expect(isPressed()).toBe(true)
  expect(kept()).toHaveLength(0)
  receive(snapshot({ 1: [number] }))
  expect(isPressed()).toBe(true)
})

test('a quick second tap undoes the first', async () => {
  open()
  tap()
  tap()
  expect(isPressed()).toBe(false)
  expect(writes[1].data).toEqual({ 1: { remove: number } })

  // Confirming the first must not forget the second.
  await writes[0].confirm()
  expect(isPressed()).toBe(false)
  expect(kept()).toHaveLength(1)
  await writes[1].confirm()
  expect(isPressed()).toBe(false)
  expect(kept()).toHaveLength(0)
})

test('a rejected write removes the mark and shows the error until it is repeated', async () => {
  open()
  tap()
  await writes[0].reject('permission-denied')
  expect(isPressed()).toBe(false)
  expect(kept()).toHaveLength(0)
  expect(screen.getByRole('alert')).toBeTruthy()

  tap()
  await writes[1].confirm()
  expect(isPressed()).toBe(true)
  expect(screen.queryByRole('alert')).toBeNull()
})

test('a mark of a removed player is forgotten without an error', async () => {
  open()
  tap()
  await writes[0].reject('not-found')
  expect(kept()).toHaveLength(0)
  expect(screen.queryByRole('alert')).toBeNull()
})

test('an unconfirmed mark shows and is sent again after a reload', async () => {
  const { close } = open()
  tap()
  close()

  open()
  expect(isPressed()).toBe(true)
  expect(writes).toHaveLength(2)
  expect(writes[1].data).toEqual(writes[0].data)
  await writes[1].confirm()
  expect(kept()).toHaveLength(0)
})

test.each([
  ['game', snapshot(), 2],
  ['deal', snapshot({ tickets: '1,3' }), 1],
  ['player', snapshot({ id: 'other' }), 1],
])('an unconfirmed mark never reaches another %s', (_, player, game) => {
  const { close, receive } = open()
  tap()
  receive(player, game)
  expect(isPressed()).toBe(false)
  close()
  open(player, game)
  expect(isPressed()).toBe(false)
  expect(writes).toHaveLength(1)
})

test('a change from another device wins once the mark is confirmed', async () => {
  const { receive } = open()
  tap()
  await writes[0].confirm()
  receive(snapshot({ 1: [] }))
  expect(isPressed()).toBe(false)
})

test('confirming a mark keeps what another tab has not saved yet', async () => {
  open()
  tap()
  const [key] = kept()
  const otherNumber = `${key.slice(0, key.lastIndexOf(':'))}:99`
  window.localStorage.setItem(otherNumber, `1${Date.now()}`)
  // The other tab changed this same number later.
  window.localStorage.setItem(key, '0123')
  await writes[0].confirm()
  expect(kept().sort()).toEqual([key, otherNumber].sort())
})

test('without storage, a mark shows only when the server has it', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Quota exceeded')
  })
  const { receive } = open()
  tap()
  expect(writes).toHaveLength(1)
  expect(isPressed()).toBe(false)
  await writes[0].confirm()
  receive(snapshot({ 1: [number] }))
  expect(isPressed()).toBe(true)
})

test('marks left for more than a day are deleted, not sent', () => {
  const { close } = open()
  tap()
  const [key] = kept()
  close()
  const day = 24 * 60 * 60 * 1000
  window.localStorage.setItem(key, `1${Date.now() - day}`)
  window.localStorage.setItem(`${PREFIX}another-room`, 'broken')
  window.localStorage.setItem('backgroundCell', '{}')

  open()
  expect(isPressed()).toBe(false)
  expect(writes).toHaveLength(1)
  expect(Object.keys(window.localStorage)).toEqual(['backgroundCell'])
})
