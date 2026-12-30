const PREFIX = 'coronabingo:unsaved-mark:'
// Longer than any game. Only a mark whose game was never reopened gets here.
const LIFETIME = 24 * 60 * 60 * 1000

/** Unique per tap, so confirming one never forgets a later one. */
export const createMark = (on: boolean) => `${on ? 1 : 0}${Date.now()}`

export const isMarkOn = (mark: string) => mark.startsWith('1')

/**
 * Keeps a mark in this browser until the server has it. Each one has its own
 * entry: a shared list would let one tab erase what another just added.
 */
export const keepMark = (key: string, mark: string) => {
  try {
    window.localStorage.setItem(PREFIX + key, mark)
    return true
  } catch {
    // Blocked or full storage.
    return false
  }
}

/** Saved or rejected. A later tap on the same number, in any tab, stays. */
export const forgetMark = (key: string, mark: string) => {
  try {
    if (window.localStorage.getItem(PREFIX + key) === mark)
      window.localStorage.removeItem(PREFIX + key)
  } catch {}
}

export const readMarks = (game: string): [string, string][] => {
  try {
    return Object.keys(window.localStorage)
      .filter(item => item.startsWith(PREFIX))
      .flatMap((item): [string, string][] => {
        const mark = window.localStorage.getItem(item) || ''
        if (!(Date.now() - Number(mark.slice(1)) < LIFETIME)) {
          window.localStorage.removeItem(item)
          return []
        }
        const key = item.slice(PREFIX.length)
        return key.startsWith(game) ? [[key, mark]] : []
      })
  } catch {
    return []
  }
}
