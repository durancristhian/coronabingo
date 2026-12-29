// Lists in local storage that keep only their newest entries, so they never
// grow without limit. Blocked storage throws; each caller owns its fallback.
export const readRecent = (key: string): string[] => {
  const stored = window.localStorage.getItem(key)

  try {
    const entries = JSON.parse(stored || '[]')
    return Array.isArray(entries) ? entries : []
  } catch {
    return []
  }
}

export const writeRecent = (key: string, entries: string[], limit: number) => {
  window.localStorage.setItem(
    key,
    JSON.stringify(Array.from(new Set(entries)).slice(0, limit)),
  )
}
