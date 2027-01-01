import { CSSProperties, useEffect, useState } from 'react'

/** The second tap of a double tap lands where the dialog has just opened. */
const IGNORE_TAPS_FOR = 500

/** For the buttons of a dialog whose action cannot be undone. */
export default function useDelayedTaps(): CSSProperties {
  const [acceptsTaps, setAcceptsTaps] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setAcceptsTaps(true), IGNORE_TAPS_FOR)
    return () => window.clearTimeout(timer)
  }, [])

  // Not a class: a cached build can miss one that no other file uses.
  return { pointerEvents: acceptsTaps ? undefined : 'none' }
}
