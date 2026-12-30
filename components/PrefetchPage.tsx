import Router from 'next/router'
import { useEffect } from 'react'

const requested = new Set<string>()

/** Downloads the code of the screen that probably comes next. */
export function prefetchPage(route: string) {
  if (requested.has(route)) return
  requested.add(route)

  // Without this support (Safari), Next.js runs the code instead of storing it,
  // and a failure would make it reload the page when someone opens the screen.
  if (!document.createElement('link').relList?.supports?.('prefetch')) return

  Router.prefetch(route).catch(() => undefined)
}

/** Render it where the current screen is already usable. */
export default function PrefetchPage({ route }: { route: string }) {
  useEffect(() => prefetchPage(route), [route])

  return null
}
