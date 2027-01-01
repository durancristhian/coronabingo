import Router from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import { useRef, useState } from 'react'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getRoomRestartedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'

/** Ends the game and opens room setup. */
export default function useRestart(room: Room) {
  const { lang } = useTranslation()
  const locked = useRef(false)
  const [inProgress, setInProgress] = useState(false)
  const [error, setError] = useState(false)

  const restart = async () => {
    if (locked.current) return

    locked.current = true
    setInProgress(true)
    setError(false)

    let restarted: boolean
    try {
      restarted = await roomApi.restartGame(room)
    } catch {
      locked.current = false
      setInProgress(false)
      setError(true)
      return
    }

    if (restarted) {
      log(
        'room_restarted',
        getRoomRestartedEventParams({
          createdAt: room.date.toDate(),
          language: lang,
          playNumber: room.timesPlayed,
          replayPath: 'room_setup',
        }),
      )
    } else {
      // Room setup may stay on this screen, with the next game in progress.
      locked.current = false
      setInProgress(false)
    }

    Router.push('/room/[roomId]/admin', `/room/${room.id}/admin`)
  }

  return { error, inProgress, restart }
}
