import { beforeEach, expect, test } from 'vitest'
import { isRoomPreparedHere, rememberPreparedRoom } from '~/utils/preparedRooms'

beforeEach(() => window.localStorage.clear())

test('the 50 rooms prepared most recently are remembered', () => {
  for (let index = 1; index <= 50; index++)
    rememberPreparedRoom(`room-${index}`)
  // Opening room setup again makes a room recent.
  rememberPreparedRoom('room-1')
  rememberPreparedRoom('room-51')

  expect(isRoomPreparedHere('room-1')).toBe(true)
  expect(isRoomPreparedHere('room-2')).toBe(false)
  expect(isRoomPreparedHere('room-3')).toBe(true)
  expect(isRoomPreparedHere('room-51')).toBe(true)
  expect(isRoomPreparedHere('other')).toBe(false)
})

test('a damaged list counts as empty and is replaced', () => {
  window.localStorage.setItem('preparedRooms', '{broken')
  expect(isRoomPreparedHere('room')).toBe(false)
  rememberPreparedRoom('room')
  expect(isRoomPreparedHere('room')).toBe(true)
})
