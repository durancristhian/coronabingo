import React from 'react'
import Router from 'next/router'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import RoomAdmin from '~/pages/room/[roomId]/admin'
import { RoomContextProvider } from '~/contexts/Room'
import { PlayersContextProvider } from '~/contexts/Players'
import { Room } from '~/interfaces/models/Room'
import { GameInProgressError } from '~/models/setup'
import { database } from './database'
import { roomFixture, routerFixture, Translation } from './fixtures'

const boundary = vi.hoisted(() => ({
  createToast: vi.fn(),
  updateToast: vi.fn(),
  dismissToast: vi.fn(),
}))
vi.mock('~/hooks/useToast', () => ({ default: () => boundary }))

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
  vi.clearAllMocks()
  vi.stubGlobal('scroll', vi.fn())
  boundary.createToast.mockImplementation(
    () => boundary.createToast.mock.calls.length,
  )
})

async function setup(language: 'en' | 'es' = 'en') {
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
    <Translation language={language} router={router}>
      <RoomContextProvider>
        <PlayersContextProvider>
          <RoomAdmin />
        </PlayersContextProvider>
      </RoomContextProvider>
    </Translation>
  )
  const view = render(tree())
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
      listeners.get(id)?.({
        exists: true,
        id,
        ref: { id },
        metadata: { hasPendingWrites: false },
        data: () => roomFixture({ id, adminId: `host-${id}`, code: 'code' }),
      })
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
  const start = () =>
    screen.getByRole('button', {
      name: language === 'en' ? 'Start game' : 'Empezar partida',
    })
  return { changeRoom, navigate, start, unmount: view.unmount }
}

function queueCommit() {
  const pending = deferred()
  const commit = vi.fn(() => pending.promise)
  database.runTransaction.mockImplementationOnce(commit)
  return { ...pending, commit }
}

for (const outcome of ['resolve', 'reject'] as const) {
  test(`A ${outcome} in idle B has no stale feedback or navigation`, async () => {
    const a = queueCommit()
    const view = await setup()
    fireEvent.click(view.start())
    expect(a.commit).toHaveBeenCalledTimes(1)
    await view.navigate('b')
    await act(async () => {
      if (outcome === 'resolve') a.resolve()
      else a.reject(new Error('A failed'))
    })
    expect(Router.push).not.toHaveBeenCalled()
    expect(boundary.updateToast).not.toHaveBeenCalled()
    expect(view.start()).toBeEnabled()
  })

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

for (const language of ['en', 'es'] as const) {
  test(`A-B-A keeps A locked until rejection, then permits retry in ${language}`, async () => {
    const a = queueCommit()
    const retry = queueCommit()
    const view = await setup(language)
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
}

test('setup closes while a game is in progress and reopens after the restart', async () => {
  const view = await setup()
  view.changeRoom('a', { readyToPlay: true })
  expect(
    screen.getByRole('heading', { name: 'A game is in progress' }),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Start game' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'Name *' })).toBeNull()
  view.changeRoom('a', { readyToPlay: false, timesPlayed: 2 })
  expect(view.start()).toBeEnabled()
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
  expect(view.start()).toBeDisabled()
  await act(async () => arrive.resolve())
})

test('it waits for its own start to arrive before leaving for the room', async () => {
  const a = queueCommit()
  const view = await setup()
  fireEvent.click(view.start())
  await act(async () => a.resolve())
  // The room list would still say that the room is being prepared.
  expect(Router.push).not.toHaveBeenCalled()
  expect(view.start()).toBeDisabled()
  await act(async () => view.changeRoom('a', { readyToPlay: true }))
  expect(Router.push).toHaveBeenCalledExactlyOnceWith(
    '/room/[roomId]',
    '/room/a',
  )
})

test('a start that never arrives does not hold the host in setup', async () => {
  const a = queueCommit()
  const view = await setup()
  vi.useFakeTimers()
  fireEvent.click(view.start())
  await act(async () => a.resolve())
  expect(Router.push).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTimeAsync(3000))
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
  expect(screen.getByRole('combobox', { name: 'Host' })).toHaveValue('')
  expect(view.start()).toBeDisabled()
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

  fireEvent.click(screen.getAllByRole('button', { name: 'Remove player' })[1])
  expect(asks()).toBe(true)
  await settle(3)
  expect(asks()).toBe(false)
})
