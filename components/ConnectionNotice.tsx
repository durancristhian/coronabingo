import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef } from 'react'
import Message from '~/components/Message'

interface Props {
  lost: boolean
  onVisibilityChange: (visible: boolean) => void
}

export default function ConnectionNotice({ lost, onVisibilityChange }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!lost || !ref.current) return
    const observer = new IntersectionObserver(
      entries =>
        onVisibilityChange(entries[entries.length - 1].intersectionRatio > 0.9),
      { threshold: 0.9 },
    )
    observer.observe(ref.current)
    return () => {
      observer.disconnect()
      onVisibilityChange(true)
    }
  }, [lost])

  return (
    <div className="cb-connection-notice" ref={ref} role="status">
      {lost && (
        <Message type="information">
          <p className="text-sm">{t('playerId:no-connection')}</p>
        </Message>
      )}
    </div>
  )
}
