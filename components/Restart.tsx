import Router from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, useRef, useState } from 'react'
import Button from '~/components/Button'
import Message from '~/components/Message'
import { ArrowRotateLeftIcon } from '~/components/icons'
import useRoomCode from '~/hooks/useRoomCode'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getRoomRestartedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

interface Props {
  room: Room
}

export default function Restart({ room }: Props) {
  const { lang, t } = useTranslation()
  const { logout } = useRoomCode()
  const replayInProgress = useRef(false)
  const [inProgress, setInProgress] = useState(false)
  const [replayError, setReplayError] = useState(false)

  const replay = async () => {
    if (replayInProgress.current) return

    replayInProgress.current = true
    setInProgress(true)
    setReplayError(false)

    let restarted: boolean
    try {
      restarted = await roomApi.restartGame(room)
    } catch {
      replayInProgress.current = false
      setInProgress(false)
      setReplayError(true)
      return
    }

    if (restarted) {
      log(
        'room_restarted',
        getRoomRestartedEventParams({
          createdAt: room.date.toDate(),
          language: lang,
          playNumber: room.timesPlayed,
        }),
      )
    } else {
      // Room setup may stay on this screen, with the next game in progress.
      replayInProgress.current = false
      setInProgress(false)
    }

    if (room.activateAdminCode) {
      logout()
    }

    Router.push('/room/[roomId]/admin', `/room/${room.id}/admin`)
  }

  return (
    <Fragment>
      <p>{t('playerId:replay.description')}</p>
      {replayError && (
        <div role="alert">
          <Message type="error">{t('playerId:replay.error')}</Message>
        </div>
      )}
      <div className="mt-8 text-center">
        <Button
          aria-label={t('playerId:replay.confirm')}
          id="confirm"
          onClick={replay}
          onKeyDown={ignoreHeldEnter}
          color="red"
          aria-disabled={inProgress}
          iconLeft={<ArrowRotateLeftIcon />}
        >
          {t('playerId:replay.confirm')}
        </Button>
      </div>
    </Fragment>
  )
}
