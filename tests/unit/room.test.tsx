import React, { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { RoomContextProvider } from '~/contexts/Room'
import useRoom from '~/hooks/useRoom'
import setupApi from '~/models/setup'
import { database } from './database'
import { routerFixture, Translation } from './fixtures'

function subscribeRoom() {
  let onSnapshot!: (snapshot: unknown) => void
  let onError!: (error: Error) => void
  database.doc.mockReturnValue({
    onSnapshot: (
      _options: unknown,
      next: typeof onSnapshot,
      error: typeof onError,
    ) => {
      onSnapshot = next
      onError = error
      return vi.fn()
    },
  })
  let pathname = '/room/[roomId]'
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Translation router={routerFixture({ pathname, query: { roomId: 'a' } })}>
      <RoomContextProvider>{children}</RoomContextProvider>
    </Translation>
  )
  const hook = renderHook(() => useRoom(), { wrapper })
  return {
    ...hook,
    open: (page: string) => {
      pathname = page
      hook.rerender()
    },
    ready: () => waitFor(() => expect(onSnapshot).toBeDefined()),
    snapshot: (snapshot: Record<string, unknown>) =>
      act(() =>
        onSnapshot({ metadata: { hasPendingWrites: false }, ...snapshot }),
      ),
    fail: (error: Error) => act(() => onError(error)),
  }
}

test('a missing room is a successful lookup with no room, not a loading failure', async () => {
  const room = subscribeRoom()
  await room.ready()
  room.snapshot({ exists: false })
  expect(room.result.current).toMatchObject({
    loading: false,
    error: false,
    room: null,
  })
})

test('a failed room lookup remains a loading error', async () => {
  const room = subscribeRoom()
  await room.ready()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  room.fail(new Error('Permission denied'))
  expect(room.result.current).toMatchObject({
    loading: false,
    error: true,
    room: null,
  })
})

const setupRoom = {
  name: 'Room',
  adminId: 'old-host',
  bingoSpinner: true,
  readyToPlay: false,
  selectedNumbers: [],
}
const roomSnapshot = (changes = {}) => ({
  exists: true,
  id: 'a',
  ref: {},
  data: () => ({ ...setupRoom, ...changes }),
})

test('setup choices show at once, are saved in order and end in the last one', async () => {
  const writes: unknown[] = []
  const commits: (() => void)[] = []
  database.runTransaction.mockImplementation(async operation => {
    await operation({
      get: async () => ({ data: () => setupRoom }),
      update: (_ref: unknown, changes: unknown) => writes.push(changes),
    })
    await new Promise<void>(resolve => commits.push(resolve))
  })
  const room = subscribeRoom()
  await room.ready()
  room.snapshot(roomSnapshot())
  let first = Promise.resolve()
  act(() => {
    first = room.result.current.updateRoom(
      { bingoSpinner: false },
      setupApi.saveChoices,
    )
  })
  await waitFor(() => expect(commits).toHaveLength(1))
  act(() => {
    void room.result.current.updateRoom(
      { adminId: 'new-host' },
      setupApi.saveChoices,
    )
    void room.result.current.updateRoom(
      { bingoSpinner: true },
      setupApi.saveChoices,
    )
  })
  // An unrelated update from another device does not undo what is on screen.
  room.snapshot(roomSnapshot({ name: 'Renamed' }))
  expect(room.result.current.room).toMatchObject({
    adminId: 'new-host',
    bingoSpinner: true,
    name: 'Renamed',
  })
  await act(async () => commits[0]())
  await waitFor(() => expect(commits).toHaveLength(2))
  await act(async () => {
    commits[1]()
    await first
  })
  expect(writes).toEqual([
    { bingoSpinner: false },
    { adminId: 'new-host', bingoSpinner: true },
  ])
  // A snapshot from before the last change does not undo it either.
  room.snapshot(roomSnapshot({ bingoSpinner: false }))
  expect(room.result.current.room).toMatchObject({
    adminId: 'new-host',
    bingoSpinner: true,
  })
  room.snapshot(roomSnapshot({ adminId: 'new-host' }))
  // Once saved, other devices decide again.
  room.snapshot(roomSnapshot({ adminId: 'another-host' }))
  expect(room.result.current.room?.adminId).toBe('another-host')
})

test('a rejected setup choice returns to the saved one and can be retried', async () => {
  database.runTransaction
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(undefined)
  const room = subscribeRoom()
  await room.ready()
  room.snapshot(roomSnapshot())
  await act(async () => {
    await expect(
      room.result.current.updateRoom(
        { bingoSpinner: false },
        setupApi.saveChoices,
      ),
    ).rejects.toThrow('Offline')
  })
  expect(room.result.current.room?.bingoSpinner).toBe(true)
  await act(() =>
    room.result.current.updateRoom(
      { bingoSpinner: false },
      setupApi.saveChoices,
    ),
  )
  expect(room.result.current.room?.bingoSpinner).toBe(false)
})

test('a queued sound write is not exposed as a committed room command', async () => {
  const room = subscribeRoom()
  await room.ready()
  const base = { name: 'Room', soundToPlay: '', timesPlayed: 1 }
  room.snapshot({
    exists: true,
    id: 'a',
    ref: {},
    metadata: { hasPendingWrites: false },
    data: () => base,
  })
  room.snapshot({
    exists: true,
    id: 'a',
    ref: {},
    metadata: { hasPendingWrites: true },
    data: () => ({ ...base, soundToPlay: 'queued.mp3' }),
  })
  expect(room.result.current.room?.soundToPlay).toBe('')
  room.snapshot({
    exists: true,
    id: 'a',
    ref: {},
    metadata: { hasPendingWrites: false },
    data: () => ({ ...base, soundToPlay: 'queued.mp3' }),
  })
  expect(room.result.current.room?.soundToPlay).toBe('queued.mp3')
})

test('a choice from another device wins even when ours is confirmed late', async () => {
  let confirm!: () => void
  database.runTransaction.mockImplementation(
    () =>
      new Promise<void>(resolve => {
        confirm = resolve
      }),
  )
  const room = subscribeRoom()
  await room.ready()
  room.snapshot(roomSnapshot())
  let saving = Promise.resolve()
  act(() => {
    saving = room.result.current.updateRoom(
      { adminId: 'new-host' },
      setupApi.saveChoices,
    )
  })
  room.snapshot(roomSnapshot({ adminId: 'new-host' }))
  await act(async () => {
    confirm()
    await saving
  })
  room.snapshot(roomSnapshot({ adminId: 'another-host' }))
  expect(room.result.current.room?.adminId).toBe('another-host')
})
