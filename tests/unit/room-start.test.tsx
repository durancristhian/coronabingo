import Router from 'next/router'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import RoomAdmin from '~/pages/room/[roomId]/admin'
import { RoomContextProvider } from '~/contexts/Room'
import { PlayersContextProvider } from '~/contexts/Players'
import { Room } from '~/interfaces/models/Room'
import { GameInProgressError } from '~/models/setup'
import { logEvent } from '~/utils/gtag'
import { database } from './database'
import { roomFixture, routerFixture, Translation } from './fixtures'

const boundary = vi.hoisted(() => ({
  createToast: vi.fn(),
  updateToast: vi.fn(),
  dismissToast: vi.fn(),
}))
vi.mock('~/hooks/useToast', () => ({ default: () => boundary }))
vi.mock('~/utils/gtag', () => ({ logEvent: vi.fn() }))

function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.stubGlobal('scroll', vi.fn())
  boundary.createToast.mockImplementation(
    () => boundary.createToast.mock.calls.length,
  )
})

async function setup() {
  const listeners = new Map<string, (value: unknown) => void>()
  const rosters = new Map<string, (value: unknown) => void>()
  database.doc.mockImplementation((id: string) => ({
    onSnapshot: (_options: unknown, next: (value: unknown) => void) => {
      listeners.set(id, next)
      return vi.fn()
    },
    collection: () => ({
      onSnapshot: (_options: unknown, next: (value: unknown) => void) => {
        rosters.set(id, next)
        return vi.fn()
      },
    }),
  }))
  let router = routerFixture()
  const tree = () => (
    <Translation router={router}>
      <RoomContextProvider>
        <PlayersContextProvider>
          <RoomAdmin />
        </PlayersContextProvider>
      </RoomContextProvider>
    </Translation>
  )
  const view = render(tree())
  const changeRoom = (id: string, changes: Partial<Room>) =>
    act(() =>
      listeners.get(id)?.({
        exists: true,
        id,
        ref: { id },
        metadata: { hasPendingWrites: false },
        data: () =>
          roomFixture({ id, adminId: `host-${id}`, code: 'code', ...changes }),
      }),
    )
  const navigate = async (id: string) => {
    router = routerFixture({
      pathname: '/room/[roomId]/admin',
      query: { roomId: id },
    })
    view.rerender(tree())
    await waitFor(() => {
      expect(listeners.has(id)).toBe(true)
      expect(rosters.has(id)).toBe(true)
    })
    act(() => {
      changeRoom(id, {})
      rosters.get(id)?.({
        metadata: { hasPendingWrites: false },
        docs: ['host', 'player'].map(role => ({
          exists: true,
          id: `${role}-${id}`,
          ref: { id: `${role}-${id}` },
          data: () => ({ name: `${role} ${id}`, tickets: '1,2' }),
        })),
      })
    })
    await screen.findByText(`host ${id}`, { selector: 'p' })
  }
  await navigate('a')
  const start = () => screen.getByRole('button', { name: 'Open room' })
  return { changeRoom, navigate, start, unmount: view.unmount }
}

function queueCommit() {
  const pending = deferred()
  const commit = vi.fn(() => pending.promise)
  database.runTransaction.mockImplementationOnce(commit)
  return { ...pending, commit }
}

for (const outcome of ['resolve', 'reject'] as const) {
  test(`A ${outcome} after navigation cannot redirect or unlock pending B`, async () => {
    const a = queueCommit()
    const b = queueCommit()
    const view = await setup()
    act(() => {
      fireEvent.click(view.start())
      fireEvent.click(view.start())
    })
    expect(a.commit).toHaveBeenCalledTimes(1)
    await view.navigate('b')
    expect(view.start()).toBeEnabled()
    fireEvent.click(view.start())
    expect(b.commit).toHaveBeenCalledTimes(1)
    await act(async () => {
      if (outcome === 'resolve') a.resolve()
      else a.reject(new Error('A failed'))
    })
    expect(Router.push).not.toHaveBeenCalled()
    expect(boundary.updateToast).not.toHaveBeenCalled()
    expect(view.start()).toBeDisabled()
    await act(async () => b.resolve())
    await act(async () => view.changeRoom('b', { readyToPlay: true }))
    expect(Router.push).toHaveBeenCalledExactlyOnceWith(
      '/room/[roomId]',
      '/room/b',
    )
    expect(boundary.updateToast).toHaveBeenCalledWith(
      'admin:success',
      'success',
      2,
      2000,
    )
    await view.navigate('a')
    expect(view.start()).toBeEnabled()
  })

  test(`A ${outcome} after unmount cannot navigate or update feedback`, async () => {
    const a = queueCommit()
    const view = await setup()
    fireEvent.click(view.start())
    view.unmount()
    await act(async () => {
      if (outcome === 'resolve') a.resolve()
      else a.reject(new Error('A failed'))
    })
    expect(Router.push).not.toHaveBeenCalled()
    expect(boundary.updateToast).not.toHaveBeenCalled()
    expect(boundary.dismissToast).toHaveBeenCalledWith(1)
  })
}

test('A-B-A keeps A locked until rejection, then permits retry', async () => {
  const a = queueCommit()
  const retry = queueCommit()
  const view = await setup()
  fireEvent.click(view.start())
  await view.navigate('b')
  expect(view.start()).toBeEnabled()
  await view.navigate('a')
  expect(view.start()).toBeDisabled()
  fireEvent.click(view.start())
  expect(a.commit).toHaveBeenCalledTimes(1)
  await act(async () => a.reject(new Error('Try again')))
  expect(view.start()).toBeEnabled()
  expect(boundary.updateToast).toHaveBeenCalledWith('admin:error', 'error', 1)
  fireEvent.click(view.start())
  await act(async () => retry.resolve())
  await act(async () => view.changeRoom('a', { readyToPlay: true }))
  expect(Router.push).toHaveBeenCalledExactlyOnceWith(
    '/room/[roomId]',
    '/room/a',
  )
  expect(retry.commit).toHaveBeenCalledTimes(1)
  view.changeRoom('a', { readyToPlay: false, timesPlayed: 2 })
  expect(view.start()).toBeEnabled()
})

test('setup closes while a game is in progress and reopens after the restart', async () => {
  const view = await setup()
  view.changeRoom('a', { readyToPlay: true })
  expect(
    screen.getByRole('heading', { name: 'A game is in progress' }),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Open room' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'Name *' })).toBeNull()
  view.changeRoom('a', { readyToPlay: false, timesPlayed: 2 })
  expect(view.start()).toBeEnabled()
})

test('a restart that failed or that the room ignored is not counted and leaves the button usable', async () => {
  let stored = roomFixture({ readyToPlay: true, timesPlayed: 2 })
  database.runTransaction.mockImplementation(async operation =>
    operation({
      get: async () => ({ data: () => stored }),
      update: (_ref: unknown, changes: Partial<Room>) => {
        stored = { ...stored, ...changes }
      },
    }),
  )
  const view = await setup()
  const restart = async () =>
    act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Restart game' }))
    })
  // Another device already restarted game 1 and started game 2.
  view.changeRoom('a', { readyToPlay: true, timesPlayed: 1 })
  database.runTransaction.mockRejectedValueOnce(new Error('Offline'))
  await restart()
  expect(screen.getByRole('alert')).toBeVisible()
  await restart()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(stored.readyToPlay).toBe(true)
  expect(logEvent).not.toHaveBeenCalled()

  view.changeRoom('a', { readyToPlay: true, timesPlayed: 2 })
  await restart()
  expect(stored).toMatchObject({ readyToPlay: false, timesPlayed: 3 })
  expect(logEvent).toHaveBeenCalledExactlyOnceWith(
    'room_restarted',
    expect.objectContaining({ restart_number: 2 }),
  )
})

test('its own start never shows the closed setup on the way to the room', async () => {
  const a = queueCommit()
  const arrive = deferred()
  vi.mocked(Router.push).mockReturnValueOnce(arrive.promise.then(() => true))
  const view = await setup()
  fireEvent.click(view.start())
  view.changeRoom('a', { readyToPlay: true })
  await act(async () => a.resolve())
  expect(Router.push).toHaveBeenCalledTimes(1)
  expect(database.reconnect).not.toHaveBeenCalled()
  expect(view.start()).toBeDisabled()
  await act(async () => arrive.resolve())
})

test('a start that never arrives connects again and does not hold the host', async () => {
  const a = queueCommit()
  const view = await setup()
  vi.useFakeTimers()
  fireEvent.click(view.start())
  await act(async () => a.resolve())
  expect(Router.push).not.toHaveBeenCalled()
  expect(database.reconnect).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTimeAsync(3000))
  expect(database.reconnect).toHaveBeenCalledTimes(1)
  expect(Router.push).toHaveBeenCalledExactlyOnceWith(
    '/room/[roomId]',
    '/room/a',
  )
})

test('moving to another room while the start arrives never returns to it', async () => {
  const a = queueCommit()
  const view = await setup()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  fireEvent.click(view.start())
  await act(async () => a.resolve())
  await view.navigate('b')
  await act(async () => view.changeRoom('a', { readyToPlay: true }))
  await act(async () => vi.advanceTimersByTimeAsync(3000))
  expect(Router.push).not.toHaveBeenCalled()
  expect(boundary.updateToast).not.toHaveBeenCalled()
  expect(boundary.dismissToast).toHaveBeenCalledWith(1)
})

test('losing to another device that started first is not an error', async () => {
  const a = queueCommit()
  const view = await setup()
  fireEvent.click(view.start())
  view.changeRoom('a', { readyToPlay: true })
  await act(async () => a.reject(new GameInProgressError()))
  expect(boundary.updateToast).not.toHaveBeenCalled()
  expect(boundary.dismissToast).toHaveBeenCalledWith(1)
  expect(Router.push).not.toHaveBeenCalled()
  expect(
    screen.getByRole('heading', { name: 'A game is in progress' }),
  ).toBeVisible()
})

test('a host removed from another device has to be chosen again', async () => {
  const view = await setup()
  view.changeRoom('a', { adminId: 'someone-removed' })
  const host = screen.getByRole('combobox', { name: 'Host' })
  expect(host).toHaveValue('')
  fireEvent.click(view.start())
  expect(host).toHaveFocus()
  expect(host).toHaveAccessibleDescription(/Choose a host\./)
  expect(database.runTransaction).not.toHaveBeenCalled()
  view.changeRoom('a', {})
  expect(host).toBeValid()
})

test('a room with one person asks for another before opening', async () => {
  const removal = queueCommit()
  const view = await setup()
  fireEvent.click(screen.getAllByRole('button', { name: /^Remove / })[1])
  await act(async () => removal.resolve())
  fireEvent.click(view.start())
  const name = screen.getByRole('textbox', { name: 'Name *' })
  expect(name).toHaveFocus()
  expect(name).toHaveAccessibleDescription('Add at least 2 players.')
  expect(database.runTransaction).toHaveBeenCalledTimes(1)
  fireEvent.change(name, { target: { value: 'Ana' } })
  expect(name).toBeValid()
})

test('a choice that cannot be saved is undone and says so', async () => {
  const a = queueCommit()
  await setup()
  const spinner = () =>
    screen.getByRole('checkbox', { name: 'Use online bingo caller' })
  fireEvent.click(spinner())
  expect(spinner()).not.toBeChecked()
  await act(async () => a.reject(new Error('Offline')))
  expect(spinner()).toBeChecked()
  expect(boundary.createToast).toHaveBeenCalledWith('admin:error', 'error')
})

test('the browser asks before leaving until every setup change is settled', async () => {
  const commits: ReturnType<typeof deferred>[] = []
  database.runTransaction.mockImplementation(() => {
    commits.push(deferred())
    return commits[commits.length - 1].promise
  })
  await setup()
  const asks = () =>
    !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  const caller = screen.getByLabelText('Use online bingo caller')
  const settle = (index: number, error?: Error) =>
    act(async () => {
      if (error) commits[index].reject(error)
      else commits[index].resolve()
    })

  expect(asks()).toBe(false)
  fireEvent.click(caller)
  fireEvent.click(caller)
  expect(asks()).toBe(true)
  await settle(0)
  // The second choice waited for the first.
  expect(commits).toHaveLength(2)
  expect(asks()).toBe(true)
  await settle(1)
  expect(asks()).toBe(false)

  fireEvent.click(caller)
  expect(asks()).toBe(true)
  await settle(2, new Error('offline'))
  expect(asks()).toBe(false)

  fireEvent.click(screen.getAllByRole('button', { name: /^Remove / })[1])
  expect(asks()).toBe(true)
  await settle(3)
  expect(asks()).toBe(false)
})

test('a removal finishing after navigation cannot change the next room', async () => {
  const a = queueCommit()
  const b = queueCommit()
  const view = await setup()
  const caller = () =>
    screen.getByRole('checkbox', { name: 'Use online bingo caller' })
  const removePlayer = () =>
    fireEvent.click(screen.getAllByRole('button', { name: /^Remove / })[1])

  removePlayer()
  const erase = vi.fn()
  await database.runTransaction.mock.calls[0][0]({
    get: async () => ({ data: roomFixture }),
    delete: erase,
  })
  expect(erase).toHaveBeenCalledExactlyOnceWith({ id: 'player-a' })
  await view.navigate('b')
  expect(caller()).toBeEnabled()
  removePlayer()
  expect(caller()).toBeDisabled()
  await view.navigate('a')
  expect(caller()).toBeDisabled()
  await view.navigate('b')
  await act(async () => a.resolve())
  expect(screen.getByRole('combobox', { name: 'Host' })).toHaveValue('host-b')
  expect(caller()).toBeDisabled()
  expect(screen.getByText('player b', { selector: 'p' })).toBeVisible()
  await act(async () => b.resolve())
  await view.navigate('a')
  expect(screen.queryByText('player a', { selector: 'p' })).toBeNull()
})

test('claiming with a button stops being new after six months', async () => {
  vi.useFakeTimers({ now: Date.UTC(2027, 5, 30, 12), toFake: ['Date'] })
  const view = await setup()
  const option = () =>
    document.querySelector('label[for=prize-claims]')?.textContent
  expect(option()).toContain('New')
  vi.setSystemTime(Date.UTC(2027, 6, 1, 12))
  view.changeRoom('a', {})
  expect(option()).not.toContain('New')
})
