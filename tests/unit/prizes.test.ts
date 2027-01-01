import { expect, test } from 'vitest'
import { Ticket } from '~/interfaces/custom/Ticket'
import { Prize, Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import {
  getBestChance,
  getCandidates,
  getPrizes,
  isPrizeOpen,
} from '~/utils/prizes'
import { database, storedRoom } from './database'
import { roomFixture } from './fixtures'

/** One row per decade, so every number is easy to follow. */
const card = (id: number, rows: number[][]): Ticket => ({
  id,
  numbers: rows.flatMap(row => [...row, null, null, null, null]),
})
const ana = card(1, [
  [1, 2, 3, 4, 5],
  [11, 12, 13, 14, 15],
  [21, 22, 23, 24, 25],
])
const beto = card(2, [
  [5, 6, 7, 8, 9],
  [31, 32, 33, 34, 35],
  [41, 42, 43, 44, 45],
])
const newestFirst = (...numbers: number[]) => numbers.reverse()

test('a line needs a whole row of one card, and bingo the whole card', () => {
  const called = newestFirst(1, 2, 3, 4, 11, 12)
  expect(getBestChance('line', [beto, ana], called).missing).toEqual([5])
  expect(getBestChance('bingo', [beto, ana], called).missing).toHaveLength(9)
  expect(getBestChance('line', [ana], [5, ...called])).toEqual({
    completedWith: 5,
    missing: [],
    numbers: [1, 2, 3, 4, 5],
  })
})

test('with two complete rows, the one completed first counts', () => {
  const called = newestFirst(11, 12, 13, 14, 15, 1, 2, 3, 4, 5)
  expect(getBestChance('line', [ana], called).completedWith).toBe(15)
})

test('people are listed in the order their numbers were called', () => {
  const people = [
    { id: 'z', name: 'Zoe', tickets: [beto] },
    { id: 'b', name: 'Beto', tickets: [beto] },
    { id: 'a', name: 'Ana', tickets: [ana] },
    { id: 'c', name: 'Cami', tickets: [] as Ticket[] },
  ].filter(({ tickets }) => tickets.length)
  const almost = newestFirst(1, 2, 3, 4, 6, 7, 8, 9)
  expect(getCandidates('line', people, almost)).toEqual({
    oneAway: 3,
    ready: [],
  })
  const names = (called: number[]) =>
    getCandidates('line', people, called).ready.map(({ name }) => name)
  expect(names([5, ...almost])).toEqual(['Ana', 'Beto', 'Zoe'])
  expect(names(newestFirst(9, 8, 7, 6, 5, 1, 2, 3, 4))).toEqual([
    'Beto',
    'Zoe',
    'Ana',
  ])
})

const LINE = [1, 2, 3, 4, 5]
const FIVE = [5, 4, 3, 2, 1]
const prize = (changes: Partial<Prize> = {}): Prize => ({
  game: 4,
  name: 'Ana',
  newest: 5,
  numbers: LINE,
  playerId: 'ana',
  turn: 5,
  type: 'line',
  ...changes,
})
const playing = (changes: Partial<Room> = {}) =>
  roomFixture({
    prizeClaims: true,
    readyToPlay: true,
    selectedNumbers: newestFirst(...LINE),
    timesPlayed: 4,
    ...changes,
  })
const claim = (
  room: Room,
  playerId: string,
  { numbers = LINE, seen = FIVE, type = 'line' as Prize['type'] } = {},
  signal = new AbortController().signal,
) =>
  roomApi.claimPrize(
    room,
    { seen, type, winners: [{ name: playerId, numbers, playerId }] },
    signal,
  )

test('correcting a number hides its prize, and calling it again restores it', () => {
  const room = playing({ prizes: [prize()] })
  expect(getPrizes(room, [5, 4, 3, 2, 1])).toHaveLength(1)
  expect(getPrizes(room, [4, 3, 2, 1])).toEqual([])
  // An older tab restarted without clearing the prizes.
  expect(getPrizes({ ...room, timesPlayed: 5 }, [5, 4, 3, 2, 1])).toEqual([])
})

test('a prize is shared until another number is called', async () => {
  const room = playing()
  const stored = storedRoom(room)
  expect(await claim(room, 'ana')).toBe(true)
  expect(await claim(room, 'beto')).toBe(true)
  expect(stored.read().prizes).toEqual([
    prize({ name: 'ana' }),
    prize({ name: 'beto', playerId: 'beto' }),
  ])

  const next = { ...stored.read(), selectedNumbers: [60, 5, 4, 3, 2, 1] }
  const later = storedRoom(next)
  // This screen already showed the next number.
  expect(await claim(room, 'cami', { seen: [60, ...FIVE] })).toBe(false)
  expect(later.read().prizes).toHaveLength(2)
  // This one claimed while the ball was on its way.
  expect(await claim(room, 'dani', { seen: FIVE })).toBe(true)
  expect(later.read().prizes).toHaveLength(3)
  // Joining late does not reopen the prize.
  expect(await claim(room, 'eva', { seen: [60, ...FIVE] })).toBe(false)
})

test('a claim counts even when two balls are drawn while it travels', async () => {
  const room = playing()
  const numbers = [70, 60, 5, 4, 3, 2, 1]
  // Another one of the same turn was saved after both balls.
  const stored = storedRoom({
    ...room,
    prizes: [prize()],
    selectedNumbers: numbers,
  })
  expect(await claim(room, 'beto')).toBe(true)
  expect(stored.read().prizes).toHaveLength(2)
})

test('correcting a number neither closes nor reopens a prize', () => {
  const isOpen = (...seen: number[]) =>
    isPrizeOpen([prize({ newest: 60, turn: 6 })], 'line', seen)
  // 60 was a mistake for 61, and 60 comes out again later.
  expect(isOpen(...FIVE)).toBe(true)
  expect(isOpen(61, ...FIVE)).toBe(true)
  expect(isOpen(60, 61, ...FIVE)).toBe(false)
  // An older number is removed, before and after the next one.
  expect(isOpen(60, 5, 4, 3, 2)).toBe(true)
  expect(isOpen(61, 60, 5, 4, 3, 2)).toBe(false)
})

test('whoever completes with the ball drawn during a claim cannot share it', async () => {
  const room = playing()
  const stored = storedRoom({ ...room, selectedNumbers: [60, ...FIVE] })
  expect(await claim(room, 'ana')).toBe(true)
  expect(await claim(room, 'carla', { seen: [60, ...FIVE] })).toBe(false)
  expect(stored.read().prizes).toHaveLength(1)
})

test('a line nobody claimed stays open until the bingo', async () => {
  const room = playing({ selectedNumbers: [61, 60, 5, 4, 3, 2, 1] })
  storedRoom(room)
  expect(await claim(room, 'ana', { seen: [61, 60, ...FIVE] })).toBe(true)
  storedRoom({
    ...room,
    prizes: [prize({ newest: 61, turn: 7, type: 'bingo' })],
  })
  expect(await claim(room, 'ana', { seen: [61, 60, ...FIVE] })).toBe(false)
})

test('a claim is saved once, even when its answer is lost', async () => {
  const room = playing()
  const stored = storedRoom(room)
  await claim(room, 'ana')
  expect(await claim(room, 'ana')).toBe(true)
  expect(stored.read().prizes).toHaveLength(1)
})

test('the room ignores claims that do not belong to this game', async () => {
  const room = playing()
  for (const changes of [
    { prizeClaims: false },
    { readyToPlay: false },
    { timesPlayed: 5 },
  ]) {
    const stored = storedRoom({ ...room, ...changes })
    expect(await claim(room, 'ana')).toBeUndefined()
    expect(stored.read().prizes).toEqual(room.prizes)
  }
})

test('numbers corrected meanwhile do not win', async () => {
  const room = playing()
  const stored = storedRoom({ ...room, selectedNumbers: [4, 3, 2, 1] })
  expect(await claim(room, 'ana')).toBeUndefined()
  expect(stored.read().prizes).toEqual([])
})

test('a cancelled claim writes nothing', async () => {
  const room = playing()
  const stored = storedRoom(room)
  const attempt = new AbortController()
  attempt.abort()
  await expect(claim(room, 'ana', {}, attempt.signal)).rejects.toThrow()
  expect(stored.read().prizes).toEqual([])
  expect(database.runTransaction).toHaveBeenCalled()
})
