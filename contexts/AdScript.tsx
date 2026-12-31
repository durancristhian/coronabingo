import Script from 'next/script'
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react'
import { hideUnrequestedAutoAds } from '~/utils/hideUnrequestedAutoAds'

type ScriptStatus = 'loading' | 'ready' | 'unavailable'
const AdScriptStatus = createContext<ScriptStatus>('loading')

export const useAdScriptStatus = () => useContext(AdScriptStatus)

export function AdScriptProvider({ children }: { children: ReactNode }) {
  // The isolated UI runner intercepts this script and blocks external traffic.
  const enabled =
    process.env.NODE_ENV === 'production' || process.env.UI_TESTS === '1'
  const [status, setStatus] = useState<ScriptStatus>(
    enabled ? 'loading' : 'unavailable',
  )

  useEffect(() => {
    if (status !== 'loading') return
    const timeout = window.setTimeout(() => setStatus('unavailable'), 5_000)
    return () => window.clearTimeout(timeout)
  }, [status])

  useEffect(() => {
    if (enabled) hideUnrequestedAutoAds()
  }, [enabled])

  return (
    <AdScriptStatus.Provider value={status}>
      {children}
      {enabled && (
        <Script
          id="adsense-script"
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6231280485856921"
          crossOrigin="anonymous"
          // Auto ads inserts nodes into the server HTML, so it must follow hydration.
          strategy="afterInteractive"
          // A late SDK must not reopen manual slots after the loading deadline.
          onReady={() =>
            setStatus(current => (current === 'loading' ? 'ready' : current))
          }
          onError={() => setStatus('unavailable')}
        />
      )}
    </AdScriptStatus.Provider>
  )
}
