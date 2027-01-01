import useTranslation from 'next-translate/useTranslation'
import { useEffect } from 'react'
import useConnectionLost from '~/hooks/useConnectionLost'
import useToast from '~/hooks/useToast'

/** Stays until the connection returns. Closing it lasts for that cut. */
export default function ConnectionNotice() {
  const { lang } = useTranslation()
  const lost = useConnectionLost()
  const { createClosableToast, dismissToast } = useToast()

  useEffect(() => {
    if (!lost) return
    const toastId = createClosableToast('playerId:no-connection')
    return () => dismissToast(toastId)
  }, [lang, lost])

  return null
}
