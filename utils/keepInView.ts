const SETTLE_TIME = 2500

// Cards and lists arrive after the game starts and push the content below them.
// Keep the element centered until the page settles or the person takes over.
export function keepInView(element: HTMLElement) {
  const center = () => element.scrollIntoView({ block: 'center' })
  const observer = new ResizeObserver(center)
  const events = ['wheel', 'touchmove', 'pointerdown'] as const
  let timeout = 0
  const stop = () => {
    observer.disconnect()
    window.clearTimeout(timeout)
    events.forEach(name => window.removeEventListener(name, stop))
  }
  timeout = window.setTimeout(stop, SETTLE_TIME)
  observer.observe(document.body)
  events.forEach(name => window.addEventListener(name, stop, { passive: true }))
  // Pages scroll to the top when they open; run after that.
  window.requestAnimationFrame(center)
  return stop
}
