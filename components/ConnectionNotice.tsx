import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef, useState } from 'react'
import Message from '~/components/Message'
import useRoom from '~/hooks/useRoom'
import { isServerReachable, reconnect } from '~/utils/firebase'

/** Most cuts end sooner, and coming back from another app too. */
const SHOW_AFTER = 5000
/** Firestore alone needs over three minutes to notice a silent cut. */
const CHECK_EVERY = 20000

/** Starts again each time the page is visible, and stops when it is not. */
const whileVisible = (start: () => () => void) => {
  let stop: (() => void) | undefined
  const update = () => {
    stop?.()
    stop = document.hidden ? undefined : start()
  }
  update()
  document.addEventListener('visibilitychange', update)
  return () => {
    document.removeEventListener('visibilitychange', update)
    stop?.()
  }
}

export default function ConnectionNotice() {
  const { t } = useTranslation()
  const { outdated } = useRoom()
  const [shown, setShown] = useState(false)
  const latest = useRef(outdated)
  latest.current = outdated
  const answered = useRef(false)

  useEffect(() => {
    if (!outdated) return
    return whileVisible(() => {
      const timer = window.setTimeout(() => setShown(true), SHOW_AFTER)
      return () => {
        window.clearTimeout(timer)
        setShown(false)
      }
    })
  }, [outdated])

  // A check never shows the notice. When it disagrees with Firestore, Firestore
  // connects again and decides.
  useEffect(
    () =>
      whileVisible(() => {
        let active = true
        const check = async () => {
          const answers = await isServerReachable()
          if (!active) return
          answered.current = answered.current || answers
          // Something that always blocks the check says nothing about the game.
          if (answered.current && answers === latest.current) void reconnect()
        }
        void check()
        const timer = window.setInterval(check, CHECK_EVERY)
        return () => {
          active = false
          window.clearInterval(timer)
        }
      }),
    [],
  )

  return (
    <div className="cb-connection-notice" role="status">
      {shown && (
        <Message type="information">
          <p className="text-sm">{t('playerId:no-connection')}</p>
        </Message>
      )}
    </div>
  )
}
