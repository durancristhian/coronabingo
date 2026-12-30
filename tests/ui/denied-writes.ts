import { APIRequestContext, Page } from '@playwright/test'
import { firestorePort, projectId } from './environment'
import { expect } from './fixtures'

/**
 * Rejects writes to one room, or to its players, while `action` runs.
 * Other tests share the emulator, so its rules must never be replaced.
 */
export async function withDeniedWrites(
  page: Page,
  request: APIRequestContext,
  target: 'room' | 'players',
  action: () => Promise<void>,
) {
  const roomId = /\/room\/([^/?#]+)/.exec(page.url())?.[1]
  if (!roomId) throw new Error(`No room in ${page.url()}`)
  const collection =
    target === 'room' ? 'deniedRoomWrites' : 'deniedPlayerWrites'
  const url = `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/${collection}/${roomId}`
  // The emulator lets this token skip the rules.
  const headers = { Authorization: 'Bearer owner' }
  const denied = await request.patch(url, { headers, data: { fields: {} } })
  expect(denied.ok()).toBeTruthy()
  try {
    await action()
  } finally {
    const allowed = await request.delete(url, { headers })
    expect(allowed.ok()).toBeTruthy()
  }
}
