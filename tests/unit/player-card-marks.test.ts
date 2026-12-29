import { beforeEach, expect, test, vi } from 'vitest'
import { markPlayerCardOpened } from '~/utils/analyticsEvents'

const listKey = 'coronabingo:analytics:player-cards-opened'
const legacyPrefix = 'coronabingo:analytics:player-card-opened:v1'

beforeEach(() => window.localStorage.clear())

test('each game counts once and only the newest 200 are kept', () => {
  expect(markPlayerCardOpened('room', 'player', 1)).toBe(true)
  expect(markPlayerCardOpened('room', 'player', 1)).toBe(false)
  for (let play = 2; play <= 250; play++) {
    expect(markPlayerCardOpened('room', 'player', play)).toBe(true)
  }
  const stored = JSON.parse(window.localStorage.getItem(listKey) || '[]')
  expect(stored).toHaveLength(200)
  expect(stored[0]).toBe('room:player:250')
  expect(window.localStorage).toHaveLength(1)
})

test('marks from earlier versions still count and their keys are removed', () => {
  window.localStorage.setItem(`${legacyPrefix}:room:player:1`, '1')
  window.localStorage.setItem(`${legacyPrefix}:room:player:2`, '1')
  window.localStorage.setItem('backgroundCell', '{}')

  expect(markPlayerCardOpened('room', 'player', 2)).toBe(false)
  expect(Object.keys(window.localStorage).sort()).toEqual([
    'backgroundCell',
    listKey,
  ])
  expect(markPlayerCardOpened('room', 'player', 1)).toBe(false)
  expect(markPlayerCardOpened('room', 'player', 3)).toBe(true)
})

test('a damaged list starts over', () => {
  window.localStorage.setItem(listKey, '{broken')
  expect(markPlayerCardOpened('room', 'player', 1)).toBe(true)
  expect(markPlayerCardOpened('room', 'player', 1)).toBe(false)
})

test('a game already counted stays counted when storage is full', () => {
  markPlayerCardOpened('room', 'player', 1)
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('Quota exceeded')
    })
  expect(markPlayerCardOpened('room', 'player', 1)).toBe(false)
  write.mockRestore()
})
