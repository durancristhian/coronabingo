import { expect, test, vi } from 'vitest'
import roomApi from '~/models/room'
import setupApi, { GameInProgressError } from '~/models/setup'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { database } from './database'
import { roomFixture } from './fixtures'

interface Write {
  data?: unknown
  ref: unknown
  type: 'delete' | 'set' | 'update'
}

/** Firestore writes nothing when the operation throws. */
function storedRoom(stored: Room | undefined) {
  const writes: Write[] = []
  database.runTransaction.mockImplementation(async operation => {
    const pending: Write[] = []
    const result = await operation({
      delete: (ref: unknown) => pending.push({ ref, type: 'delete' }),
      get: async () => ({ data: () => stored }),
      set: (ref: unknown, data: unknown) =>
        pending.push({ data, ref, type: 'set' }),
      update: (ref: unknown, data: unknown) =>
        pending.push({ data, ref, type: 'update' }),
    })
    writes.push(...pending)
    return result
  })
  return writes
}

const playerFixture = (id: string, changes = {}) =>
  (({
    id,
    ref: { id },
    name: id,
    tickets: '',
    ...changes,
  } as unknown) as Player)

test('starting a game keeps the saved room and gives every player clean cards', async () => {
  const saved = roomFixture({
    adminId: 'previous-host',
    code: 'protected-code',
    timesPlayed: 3,
    selectedNumbers: [5],
    soundToPlay: 'old.mp3',
    soundCommandId: 'old-command',
    confettiType: 'confetti',
  })
  const writes = storedRoom(saved)
  // Another screen may know an older game number, but shows its own choices.
  const room = {
    ...saved,
    adminId: 'host',
    bingoSpinner: false,
    timesPlayed: 2,
  }
  const players = [
    playerFixture('host', { tickets: '5,6' }),
    playerFixture('guest'),
  ]

  await roomApi.startGame(room, players, ['1,2', '3,4'])

  expect(writes).toHaveLength(3)
  expect(writes[0]).toMatchObject({
    ref: room.ref,
    type: 'update',
    data: {
      adminId: 'host',
      code: 'protected-code',
      timesPlayed: 3,
      bingoSpinner: false,
      // Rooms created before the option keep it off.
      prizeClaims: false,
      prizes: [],
      readyToPlay: true,
      selectedNumbers: [],
      soundToPlay: '',
      soundCommandId: '',
      confettiType: '',
      ticketsVersion: 2,
    },
  })
  // Updates: writing a whole player would restore someone removed meanwhile.
  // Marks are removed by new card, so they do not depend on what this screen
  // knows about the previous game.
  expect(writes.slice(1)).toEqual([
    {
      ref: players[0].ref,
      type: 'update',
      data: {
        1: 'delete-field',
        2: 'delete-field',
        tickets: '1,2',
      },
    },
    {
      ref: players[1].ref,
      type: 'update',
      data: {
        3: 'delete-field',
        4: 'delete-field',
        tickets: '3,4',
      },
    },
  ])
})

test('a room of May 2020 without the later fields can start and restart', async () => {
  const {
    activateAdminCode,
    hideNumbersMeaning,
    timesPlayed,
    ...early
  } = roomFixture({ code: 'code' })
  const room = early as Room
  const writes = storedRoom(room)
  await roomApi.startGame(room, [], [])
  // Firestore rejects a write with an undefined value.
  expect(writes[0].data).toMatchObject({
    activateAdminCode,
    hideNumbersMeaning,
    timesPlayed,
  })

  const playing = { ...room, readyToPlay: true }
  const restarts = storedRoom(playing)
  await roomApi.restartGame(playing)
  expect(restarts[0].data).toMatchObject({ timesPlayed: 2 })
})

test('nothing in the setup can change a game in progress', async () => {
  const room = roomFixture()
  const player = playerFixture('guest')
  const writes = storedRoom({ ...room, readyToPlay: true })
  for (const change of [
    () => roomApi.startGame(room, [player], ['1,2']),
    () => setupApi.addPlayer(room, player),
    () => setupApi.removePlayer(room, player),
    () => setupApi.saveChoices(room, { bingoSpinner: false }),
  ]) {
    await expect(change()).rejects.toBeInstanceOf(GameInProgressError)
  }
  expect(writes).toEqual([])
})

test('a room that no longer exists rejects setup changes', async () => {
  storedRoom(undefined)
  await expect(
    setupApi.saveChoices(roomFixture(), { bingoSpinner: false }),
  ).rejects.toThrow('does not exist')
})

test('adding saves the player without cards or local fields', async () => {
  const room = roomFixture()
  const player = playerFixture('guest')
  const writes = storedRoom(room)
  await setupApi.addPlayer(room, player)
  expect(writes).toEqual([
    {
      ref: player.ref,
      type: 'set',
      data: { name: 'guest', tickets: '' },
    },
  ])
})

test('removing the host also leaves the room without one', async () => {
  const room = roomFixture({ adminId: 'host' })
  const writes = storedRoom(room)
  await setupApi.removePlayer(room, playerFixture('guest'))
  expect(writes).toEqual([{ ref: { id: 'guest' }, type: 'delete' }])
  await setupApi.removePlayer(room, playerFixture('host'))
  expect(writes.slice(1)).toEqual([
    { ref: { id: 'host' }, type: 'delete' },
    { ref: room.ref, type: 'update', data: { adminId: '' } },
  ])
})

test('restarting preserves room setup and advances only the game state', async () => {
  const room = roomFixture({
    readyToPlay: true,
    timesPlayed: 4,
    selectedNumbers: [3],
  })
  const writes = storedRoom(room)
  await roomApi.restartGame(room)
  expect(writes).toEqual([
    {
      ref: room.ref,
      type: 'update',
      data: {
        prizes: [],
        readyToPlay: false,
        selectedNumbers: [],
        soundToPlay: '',
        soundCommandId: '',
        confettiType: '',
        timesPlayed: 5,
      },
    },
  ])
})

test('a restart whose answer is lost still says that it happened', async () => {
  const room = roomFixture({ readyToPlay: true, timesPlayed: 4 })
  database.runTransaction.mockImplementation(async operation => {
    const attempt = (stored: Room) =>
      operation({
        get: async () => ({ data: () => stored }),
        update: () => undefined,
      })
    await attempt(room)
    return attempt({ ...room, readyToPlay: false, timesPlayed: 5 })
  })
  expect(await roomApi.restartGame(room)).toBe(true)
})

test('a late restart cannot end the next game', async () => {
  const room = roomFixture({ readyToPlay: true, timesPlayed: 4 })
  const writes = storedRoom({ ...room, timesPlayed: 5 })
  await roomApi.restartGame(room)
  expect(writes).toEqual([])
})

const { signal } = new AbortController()

/** A room being played, with the people its server list has. */
const playedRoom = (ids: string[], changes: Partial<Room> = {}) => {
  const get = vi.fn(async () => ({
    docs: ids.map(id => ({ ref: { id } })),
  }))
  const room = roomFixture({
    ref: ({ collection: () => ({ get }) } as unknown) as Room['ref'],
    readyToPlay: true,
    timesPlayed: 4,
    selectedNumbers: [3],
    confettiType: 'confetti',
    ...changes,
  })
  return { get, room }
}

test('a replay deals new cards to everyone and keeps playing in one write', async () => {
  const { get, room } = playedRoom(['host', 'guest'])
  const writes = storedRoom(room)
  expect(await roomApi.replayGame(room, ['1,2', '3,4', '5,6'], signal)).toBe(2)
  // The list this browser kept could miss someone.
  expect(get).toHaveBeenCalledWith({ source: 'server' })
  expect(writes).toEqual([
    {
      ref: room.ref,
      type: 'update',
      data: {
        prizes: [],
        selectedNumbers: [],
        soundToPlay: '',
        soundCommandId: '',
        confettiType: '',
        ticketsVersion: 2,
        timesPlayed: 5,
      },
    },
    {
      ref: { id: 'host' },
      type: 'update',
      data: { 1: 'delete-field', 2: 'delete-field', tickets: '1,2' },
    },
    {
      ref: { id: 'guest' },
      type: 'update',
      data: { 3: 'delete-field', 4: 'delete-field', tickets: '3,4' },
    },
  ])
})

test('a late replay cannot end the next game, nor one in room setup', async () => {
  const { room } = playedRoom(['host'])
  for (const changes of [{ timesPlayed: 5 }, { readyToPlay: false }]) {
    const writes = storedRoom({ ...room, ...changes })
    expect(await roomApi.replayGame(room, ['1,2'], signal)).toBeUndefined()
    expect(writes).toEqual([])
  }
})

test('a replay without the list of people changes nothing', async () => {
  const { get, room } = playedRoom(['host'])
  const writes = storedRoom(room)
  get.mockRejectedValueOnce(new Error('Offline'))
  await expect(roomApi.replayGame(room, ['1,2'], signal)).rejects.toThrow(
    'Offline',
  )
  expect(writes).toEqual([])
})

test('a cancelled replay writes nothing when the connection comes back', async () => {
  const { get, room } = playedRoom(['host'])
  const writes = storedRoom(room)
  const attempt = new AbortController()
  get.mockImplementationOnce(async () => {
    attempt.abort()
    return { docs: [{ ref: { id: 'host' } }] }
  })
  await expect(
    roomApi.replayGame(room, ['1,2'], attempt.signal),
  ).rejects.toThrow('cancelled')
  expect(writes).toEqual([])
})

test.each([
  ['its answer is lost', '1,2', 1],
  ['another device wins', '7,8', undefined],
])(
  'a replay counts as ours only if we dealt the cards: %s',
  async (_, tickets, count) => {
    const { room } = playedRoom(['host'])
    database.runTransaction.mockImplementation(async operation => {
      const attempt = (timesPlayed: number) =>
        operation({
          get: async (ref: unknown) => ({
            data: () =>
              ref === room.ref ? { ...room, timesPlayed } : { tickets },
          }),
          update: () => undefined,
        })
      await attempt(4)
      return attempt(5)
    })
    expect(await roomApi.replayGame(room, ['1,2'], signal)).toBe(count)
  },
)
