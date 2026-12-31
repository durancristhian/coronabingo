import { expect, test, vi } from 'vitest'
import roomApi from '~/models/room'
import { Room } from '~/interfaces/models/Room'
import { database, storedRoom } from './database'
import { roomFixture } from './fixtures'

test('repeating a physical call or correction never undoes it', async () => {
  const room = roomFixture({ readyToPlay: true, bingoSpinner: false })
  const stored = storedRoom(room)
  expect(await roomApi.changeCalledNumber(room, 7, true)).toEqual([7])
  expect(await roomApi.changeCalledNumber(room, 7, true)).toEqual([7])
  expect(stored.read().selectedNumbers).toEqual([7])
  await roomApi.changeCalledNumber(room, 7, false)
  await roomApi.changeCalledNumber(room, 7, false)
  expect(stored.read().selectedNumbers).toEqual([])
})

test('the last online draw reaches exactly 90 and exhaustion is a no-op', async () => {
  const room = roomFixture({
    readyToPlay: true,
    selectedNumbers: Array.from({ length: 89 }, (_, index) => index + 1),
  })
  const stored = storedRoom(room)
  await roomApi.changeCalledNumber(room)
  expect(stored.read().selectedNumbers[0]).toBe(90)
  expect(new Set(stored.read().selectedNumbers).size).toBe(90)
  await roomApi.changeCalledNumber(room)
  expect(stored.read().selectedNumbers).toHaveLength(90)
})

test('one tap calls one number when the answer to its save is lost', async () => {
  const room = roomFixture({ readyToPlay: true, selectedNumbers: [5] })
  let stored: Partial<Room> = room
  // Firestore saves, loses the answer and runs the operation again.
  database.runTransaction.mockImplementation(async operation => {
    const attempt = () =>
      operation({
        get: async () => ({ data: () => stored }),
        update: (_ref: unknown, changes: Partial<Room>) => {
          stored = { ...stored, ...changes }
        },
      })
    await attempt()
    return attempt()
  })
  const saved = await roomApi.changeCalledNumber(room)
  expect(stored.selectedNumbers).toHaveLength(2)
  expect(saved).toEqual(stored.selectedNumbers)
})

test('two hosts drawing at once both call their number', async () => {
  const room = roomFixture({ readyToPlay: true, selectedNumbers: [5] })
  const saves: Partial<Room>[] = []
  // The other host saves first, so this save is rejected and tried again.
  database.runTransaction.mockImplementation(async operation => {
    const attempt = (selectedNumbers: number[]) =>
      operation({
        get: async () => ({ data: () => ({ ...room, selectedNumbers }) }),
        update: (_ref: unknown, changes: Partial<Room>) => saves.push(changes),
      })
    await attempt([5])
    return attempt([9, 5])
  })
  vi.spyOn(Math, 'random').mockReturnValue(0)
  expect(await roomApi.changeCalledNumber(room)).toEqual([1, 9, 5])
  expect(saves[1]).toEqual({ selectedNumbers: [1, 9, 5] })
})

test('setup and invalid physical numbers cannot produce a call', async () => {
  const room = roomFixture({ readyToPlay: false, bingoSpinner: false })
  const stored = storedRoom(room)
  await roomApi.changeCalledNumber(room, 7)
  expect(stored.read().selectedNumbers).toEqual([])
  const playing = { ...room, readyToPlay: true }
  const active = storedRoom(playing)
  await roomApi.changeCalledNumber(playing, 91)
  expect(active.read().selectedNumbers).toEqual([])
})
