import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, vi } from 'vitest'

import { database } from './database'

document.body.innerHTML = '<div id="__next"></div>'

beforeEach(() => {
  database.doc.mockReset().mockImplementation(() => {
    throw new Error('Supply a controlled Firestore boundary in this test')
  })
  database.isServerReachable.mockReset().mockResolvedValue(true)
  database.reconnect.mockReset()
  database.runTransaction.mockReset()
})

vi.mock('next/router', async importOriginal => {
  const actual = await importOriginal<typeof import('next/router')>()
  return { ...actual, default: { locale: 'en', push: vi.fn() } }
})

// Isolated tests must explicitly supply their database boundary.
vi.mock('~/utils/firebase', async () => {
  const { database } = await import('./database')
  return {
    isServerReachable: database.isServerReachable,
    reconnect: database.reconnect,
    roomsRef: { doc: database.doc },
    runTransaction: database.runTransaction,
    FieldValue: {
      arrayRemove: (value: unknown) => ({ remove: value }),
      arrayUnion: (value: unknown) => ({ union: value }),
      delete: () => 'delete-field',
    },
    Timestamp: {
      now: () => ({ toDate: () => new Date('2026-11-06T00:00:00Z') }),
      fromDate: (date: Date) => ({ toDate: () => date }),
    },
  }
})

afterEach(() => {
  cleanup()
  // The library keeps them outside React.
  toast.dismiss()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
