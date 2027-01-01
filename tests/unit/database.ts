import { vi } from 'vitest'
import { Room } from '~/interfaces/models/Room'

export const database = {
  doc: vi.fn(),
  isServerReachable: vi.fn(),
  reconnect: vi.fn(),
  runTransaction: vi.fn(),
}

export function storedRoom(initial: Room) {
  let current = initial
  database.runTransaction.mockImplementation(async operation =>
    operation({
      get: async () => ({ data: () => current }),
      update: (_ref: unknown, changes: Partial<Room>) => {
        current = { ...current, ...changes }
      },
    }),
  )
  return { read: () => current }
}
