import { publicContact, siteOrigin } from '~/utils/publicContent'

const COMMENT_FIELD = 'entry.967853299'
const TIMEOUT = 8000
const productionHost = new URL(siteOrigin).host

// Server only. Google Forms has no official submission API: this posts what its
// own page posts. It answers 200 only when it records the response; an invalid,
// closed or sign-in-only form answers with an error or a redirect.
export async function deliverFeedback(text: string, host: string) {
  // Isolated runs exercise the whole journey without reaching the real form.
  if (process.env.UI_TESTS === '1') return

  // Preview and local comments share the form, so label them for the owner.
  const label = host.replace(/^www\./, '') === productionHost ? '' : '[prueba] '
  const response = await fetch(publicContact.feedbackSubmitUrl, {
    body: new URLSearchParams({ [COMMENT_FIELD]: `${label}${text}` }),
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (response.status !== 200) {
    throw new Error(`Feedback form answered ${response.status}`)
  }
}
