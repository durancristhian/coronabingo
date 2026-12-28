import { publicContact } from '~/utils/publicContent'

const COMMENT_FIELD = 'entry.967853299'
const TIMEOUT = 8000

// Everything outside Production is labelled so the owner can tell it apart.
const label = () => {
  const environment = process.env.VERCEL_ENV || 'local'
  return environment === 'production' ? '' : `[${environment}] `
}

// Server only. Google Forms has no official submission API: this posts what its
// own page posts. It answers 200 only when it records the response; an invalid,
// closed or sign-in-only form answers with an error or a redirect.
export async function deliverFeedback(text: string) {
  if (process.env.UI_TESTS === '1') {
    throw new Error('UI tests must not reach the feedback form.')
  }
  const response = await fetch(publicContact.feedbackSubmitUrl, {
    body: new URLSearchParams({ [COMMENT_FIELD]: `${label()}${text}` }),
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (response.status !== 200) {
    throw new Error(`Feedback form answered ${response.status}`)
  }
}
