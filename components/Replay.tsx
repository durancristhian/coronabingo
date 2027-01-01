import useTranslation from 'next-translate/useTranslation'
import { Fragment, useEffect, useRef, useState } from 'react'
import Button from '~/components/Button'
import Message from '~/components/Message'
import { GearIcon, PlayIcon } from '~/components/icons'
import usePendingOperation from '~/hooks/usePendingOperation'
import useRestart from '~/hooks/useRestart'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import {
  getRoomRestartedEventParams,
  getRoomStartedEventParams,
} from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'
import { shuffleTickets } from '~/utils/shuffleTickets'

/** The second tap of a double tap lands where the dialog has just opened. */
const IGNORE_TAPS_FOR = 500
/** A lost connection may say nothing for a minute. */
const GIVE_UP_AFTER = 10000

interface Props {
  descriptionId: string
  room: Room
}

/** Another game, in one step with the same people or through room setup. */
export default function Replay({ descriptionId, room }: Props) {
  const { lang, t } = useTranslation()
  const { pending, run } = usePendingOperation()
  const [replayed, setReplayed] = useState(false)
  const [error, setError] = useState(false)
  const setup = useRestart(room)
  const attempt = useRef<AbortController>()
  const [acceptsTaps, setAcceptsTaps] = useState(false)
  // Once replayed, the new game closes this dialog as soon as it arrives.
  const inProgress = pending || replayed || setup.inProgress
  const calledCount = room.selectedNumbers?.length || 0

  useEffect(() => {
    const timer = window.setTimeout(() => setAcceptsTaps(true), IGNORE_TAPS_FOR)
    return () => window.clearTimeout(timer)
  }, [])

  // Closing the dialog cancels what has not been saved.
  useEffect(() => () => attempt.current?.abort(), [])

  const startNextGame = async (signal: AbortSignal) => {
    const playerCount = await roomApi.replayGame(room, shuffleTickets(), signal)
    if (!playerCount) return
    setReplayed(true)
    const game = {
      createdAt: room.date.toDate(),
      language: lang,
      replayPath: 'same_players' as const,
    }
    const playNumber = room.timesPlayed || 1
    log('room_restarted', getRoomRestartedEventParams({ ...game, playNumber }))
    log(
      'room_started',
      getRoomStartedEventParams({
        ...game,
        hideNumbersMeaning: room.hideNumbersMeaning,
        playNumber: playNumber + 1,
        playerCount,
        usesOnlineSpinner: room.bingoSpinner,
      }),
    )
  }

  const replay = () =>
    run(async () => {
      setError(false)
      const current = new AbortController()
      attempt.current = current
      const timer = window.setTimeout(() => current.abort(), GIVE_UP_AFTER)
      const cancelled = new Promise<never>((_, reject) => {
        current.signal.addEventListener('abort', reject)
      })
      try {
        await Promise.race([startNextGame(current.signal), cancelled])
      } catch {
        setError(true)
      } finally {
        window.clearTimeout(timer)
      }
    })

  return (
    <Fragment>
      <div id={descriptionId}>
        {calledCount ? (
          <Fragment>
            <p>{t('playerId:replay.description', { count: calledCount })}</p>
            <p className="mt-4">{t('playerId:replay.check-winner')}</p>
          </Fragment>
        ) : (
          <p>{t('playerId:replay.description-no-numbers')}</p>
        )}
      </div>
      {(error || setup.error) && !inProgress && (
        <div role="alert" className="mt-4">
          <Message type="error">
            {t(error ? 'playerId:replay.error' : 'playerId:restart.error')}
          </Message>
        </div>
      )}
      {/* Not a class: a cached build can miss one that no other file uses. */}
      <div
        className="mt-8"
        style={{ pointerEvents: acceptsTaps ? undefined : 'none' }}
      >
        <Button
          id="replay-same-players"
          className="w-full"
          onClick={() => {
            if (!inProgress) void replay()
          }}
          onKeyDown={ignoreHeldEnter}
          color="green"
          aria-disabled={inProgress}
          iconLeft={<PlayIcon />}
        >
          {t('playerId:replay.same-players')}
        </Button>
        <Button
          id="confirm"
          className="mt-4 w-full"
          onClick={() => {
            if (inProgress) return
            setError(false)
            void setup.restart()
          }}
          onKeyDown={ignoreHeldEnter}
          color="red"
          aria-disabled={inProgress}
          iconLeft={<GearIcon />}
        >
          {t('playerId:replay.change-setup')}
        </Button>
      </div>
    </Fragment>
  )
}
