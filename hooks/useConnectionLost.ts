import { useEffect, useRef, useState } from 'react'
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

/** Whether the screen has been out of date long enough to say so. */
export default function useConnectionLost() {
  const { outdated } = useRoom()
  const [lost, setLost] = useState(false)
  const latest = useRef(outdated)
  latest.current = outdated
  const answered = useRef(false)

  useEffect(() => {
    if (!outdated) return
    return whileVisible(() => {
      const timer = window.setTimeout(() => setLost(true), SHOW_AFTER)
      return () => {
        window.clearTimeout(timer)
        setLost(false)
      }
    })
  }, [outdated])

  // A check only makes Firestore connect again. Firestore decides the rest.
  useEffect(
    () =>
      whileVisible(() => {
        let active = true
        // Firestore may be waiting to retry since before the page was visible.
        let wasAnswering = false
        const check = async () => {
          const answers = await isServerReachable()
          if (!active) return
          answered.current = answered.current || answers
          // Once per recovery: if only Firestore fails, its own waits apply.
          const recovered = answers && !wasAnswering && latest.current
          // Something that always blocks the check says nothing about the game.
          const cut = !answers && answered.current && !latest.current
          wasAnswering = answers
          if (recovered || cut) void reconnect()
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

  return lost
}
