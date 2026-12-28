const TIMEOUT = 15000

// Resolves only when our server confirms the delivery.
export async function sendFeedback(text: string) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), TIMEOUT)
  try {
    const response = await fetch('/api/feedback', {
      body: JSON.stringify({ text }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`Feedback answered ${response.status}`)
  } finally {
    window.clearTimeout(timeout)
  }
}
