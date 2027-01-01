import { useEffect } from 'react'
import useConnectionLost from '~/hooks/useConnectionLost'
import useToast from '~/hooks/useToast'

/** Stays until the connection returns. Closing it lasts for that cut. */
export default function ConnectionNotice() {
  const lost = useConnectionLost()
  const { createClosableToast, dismissToast } = useToast()

  useEffect(() => {
    if (!lost) return
    const toastId = createClosableToast('playerId:no-connection')
    return () => dismissToast(toastId)
  }, [lost])

  return null
}
