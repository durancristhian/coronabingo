import { readRecent, writeRecent } from './recentStorage'

const STORAGE_KEY = 'preparedRooms'
const LIMIT = 50

// Rooms whose setup was opened in this browser. There is no login, so this only
// decides what to show; it does not protect anything.
export const isRoomPreparedHere = (roomId: string) => {
  try {
    return readRecent(STORAGE_KEY).includes(roomId)
  } catch {
    return false
  }
}

export const rememberPreparedRoom = (roomId: string) => {
  try {
    writeRecent(STORAGE_KEY, [roomId, ...readRecent(STORAGE_KEY)], LIMIT)
  } catch {
    // Layout already replaces the app when storage is unavailable.
  }
}
