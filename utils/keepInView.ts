const SETTLE_TIME = 2500
const CHECK_EVERY = 100

// Opening a page scrolls to the top, and cards and lists arrive later and push
// down the content below them. Keep the element centered until the page settles
// or the person takes over.
export function keepInView(element: HTMLElement) {
  const events = ['wheel', 'touchmove', 'pointerdown'] as const
  const center = () => element.scrollIntoView({ block: 'center' })
  const interval = window.setInterval(center, CHECK_EVERY)
  const stop = () => {
    window.clearInterval(interval)
    events.forEach(name => window.removeEventListener(name, stop))
  }
  window.setTimeout(stop, SETTLE_TIME)
  events.forEach(name => window.addEventListener(name, stop, { passive: true }))
  center()
  return stop
}
