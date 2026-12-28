export interface FeedbackMessage {
  language: string
  text: string
}

/*
  PROTOTYPE: nothing leaves the browser. The real version posts to our own
  server, which delivers the text to the existing form, and rejects unless the
  delivery is confirmed.
*/
export const feedbackDemo = {
  failNext: false,
  onSent: (() => undefined) as (message: FeedbackMessage) => void,
}

export async function sendFeedback(message: FeedbackMessage) {
  await new Promise(resolve => window.setTimeout(resolve, 900))
  if (feedbackDemo.failNext) {
    feedbackDemo.failNext = false
    throw new Error('Simulated delivery failure')
  }
  feedbackDemo.onSent(message)
}
