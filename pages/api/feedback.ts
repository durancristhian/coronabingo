import { NextApiRequest, NextApiResponse } from 'next'
import { deliverFeedback } from '~/utils/deliverFeedback'
import { FEEDBACK_MAX_LENGTH } from '~/utils/feedbackLimits'

export const config = {
  api: { bodyParser: { sizeLimit: '8kb' } },
  maxDuration: 10,
}

const WINDOW = 10 * 60 * 1000
// A family or a hall full of players can share one address.
const MAX_PER_WINDOW = 30
const recent = new Map<string, number[]>()

// Best effort against repeated submissions: each server instance keeps its own
// count in memory. Addresses are never stored, logged or forwarded.
const isLimited = (address: string) => {
  const now = Date.now()
  recent.forEach((times, key) => {
    if (times.every(time => now - time > WINDOW)) recent.delete(key)
  })
  const times = (recent.get(address) || []).filter(time => now - time <= WINDOW)
  if (times.length >= MAX_PER_WINDOW) return true
  recent.set(address, [...times, now])
  return false
}

const isSameOrigin = ({ headers }: NextApiRequest) => {
  try {
    return new URL(headers.origin || '').host === headers.host
  } catch {
    return false
  }
}

async function deliver(request: NextApiRequest): Promise<number> {
  if (request.method !== 'POST') return 405
  if (!isSameOrigin(request)) return 403

  const text =
    typeof request.body?.text === 'string' && request.body.text.trim()
  if (!text || text.length > FEEDBACK_MAX_LENGTH) return 400

  const address = String(request.headers['x-forwarded-for'] || '').split(',')[0]
  if (isLimited(address)) return 429

  try {
    await deliverFeedback(text, request.headers.host || '')
    return 204
  } catch (error) {
    // The reason only; never the comment.
    console.error(error instanceof Error ? error.message : 'Feedback failed')
    return 502
  }
}

export default async function handler(
  request: NextApiRequest,
  response: NextApiResponse,
) {
  response.setHeader('Allow', 'POST')
  response.setHeader('Cache-Control', 'no-store')
  response.status(await deliver(request)).end()
}
