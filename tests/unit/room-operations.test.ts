import { expect, test } from 'vitest'
import roomApi from '~/models/room'
import { storedRoom } from './database'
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
