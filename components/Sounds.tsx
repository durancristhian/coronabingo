import { useEffect, useRef } from 'react'
import { captureException } from '@sentry/browser'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'

// After this long without being heard, a sound no longer fits the moment.
const MAX_SILENCE = 3000

interface Props {
  isAdmin: boolean
  room: Room
}

export default function Sounds({ isAdmin, room }: Props) {
  const stop = useRef<() => void>()

  // The room clears a sound when the host's copy ends, which must not cut a
  // copy that started later. Another sound, another game or leaving does.
  useEffect(() => () => stop.current?.(), [room.id, room.timesPlayed])

  useEffect(() => {
    if (!room.soundToPlay) return

    stop.current?.()
    let active = true
    const audio = new Audio(room.soundToPlay)
    audio.volume = 0.3
    let completed = false
    let silentSince = 0
    let timer: number | undefined
    const clear = () => {
      if (active && isAdmin) {
        void roomApi.clearSound(room).catch(captureException)
      }
    }
    const silence = () => {
      window.clearTimeout(timer)
      audio.onplaying = audio.onwaiting = audio.onpause = null
      audio.onended = audio.onerror = null
      audio.pause()
      audio.remove()
    }
    const finish = () => {
      if (completed) return
      completed = true
      silence()
      clear()
    }
    const wait = () => {
      if (timer) return
      silentSince = performance.now()
      timer = window.setTimeout(finish, MAX_SILENCE)
    }
    const retryCompleted = () => {
      if (completed) clear()
    }
    window.addEventListener('online', retryCompleted)
    audio.onplaying = () => {
      // A busy or sleeping device can get here before its overdue timer.
      if (timer && performance.now() - silentSince > MAX_SILENCE) finish()
      window.clearTimeout(timer)
      timer = undefined
    }
    // A dropped connection can also resume a sound long after cutting it.
    audio.onwaiting = audio.onpause = wait
    audio.onended = finish
    audio.onerror = finish
    stop.current = silence
    wait()
    void audio.play().catch(finish)

    return () => {
      active = false
      window.removeEventListener('online', retryCompleted)
    }
  }, [
    room.id,
    room.timesPlayed,
    room.soundToPlay,
    room.soundCommandId,
    isAdmin,
  ])

  return null
}
