import Router from 'next/router'
import { useEffect } from 'react'

const requested = new Set<string>()

// Safari cannot store code for later, so this adds the tags that Next.js would
// add after the tap: it skips those already in the page and waits for the screen
// they bring. A failed one is removed, so opening the screen asks for it again.
function addScripts(route: string) {
  for (const file of window.__BUILD_MANIFEST?.[route] || []) {
    const src = `/_next/${file
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`
    if (!file.endsWith('.js') || document.querySelector(`script[src="${src}"]`))
      continue
    const script = document.createElement('script')
    script.src = src
    script.onerror = () => script.remove()
    document.body.append(script)
  }
}

/** Downloads the code of the screen that probably comes next. */
export function prefetchPage(route: string) {
  if (requested.has(route)) return
  requested.add(route)

  // Without this support, a failure of Next.js's own prefetch would make it
  // reload the page when someone opens the screen.
  if (document.createElement('link').relList?.supports?.('prefetch'))
    Router.prefetch(route).catch(() => undefined)
  // Code loaded on demand leaves its tag for an instant after it has run.
  else setTimeout(() => addScripts(route))
}

/** Render it where the current screen is already usable. */
export default function PrefetchPage({ route }: { route: string }) {
  useEffect(() => prefetchPage(route), [route])

  return null
}
