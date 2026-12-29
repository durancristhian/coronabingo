const PENDING_ROOM_KEY = 'pendingRoom'

// A tab opened before a release cannot load code on demand: the server no
// longer has those files. Only a 404 for this build's own manifest proves it; a
// lost connection or a server error does not, so callers never reload for them.
export async function isReleaseReplaced() {
  try {
    const { buildId } = window.__NEXT_DATA__
    const response = await fetch(
      `/_next/static/${buildId}/_buildManifest.js`,
      // The browser keeps its own copy of this file for a year.
      { cache: 'no-store', method: 'HEAD' },
    )
    return response.status === 404
  } catch {
    return false
  }
}

export function savePendingRoom(name: string) {
  window.sessionStorage.setItem(PENDING_ROOM_KEY, name)
}

// Returns the name once, so a room is resumed after a single reload.
export function takePendingRoom() {
  try {
    const name = window.sessionStorage.getItem(PENDING_ROOM_KEY)
    window.sessionStorage.removeItem(PENDING_ROOM_KEY)
    return name
  } catch {
    return null
  }
}
