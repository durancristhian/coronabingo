/** A lost connection may say nothing for a minute. */
const GIVE_UP_AFTER = 10000

/**
 * Fails when the operation takes too long or someone cancels it. The operation
 * must read the signal before writing, so that it does nothing afterwards.
 */
export async function giveUpInTime<T>(
  attempt: AbortController,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const timer = window.setTimeout(() => attempt.abort(), GIVE_UP_AFTER)
  const cancelled = new Promise<never>((_, reject) => {
    attempt.signal.addEventListener('abort', reject)
  })
  try {
    return await Promise.race([operation(attempt.signal), cancelled])
  } finally {
    window.clearTimeout(timer)
  }
}
