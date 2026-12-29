import Link from 'next/link'
import useTranslation from 'next-translate/useTranslation'
import React, { useEffect } from 'react'
import Box from '~/components/Box'
import Confetti from '~/components/Confetti'
import Error from '~/components/Error'
import GameTable from '~/components/GameTable'
import Heading from '~/components/Heading'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import RoomCode from '~/components/RoomCode'
import Sounds from '~/components/Sounds'
import { BackgroundCellContextProvider } from '~/contexts/BackgroundCell'
import usePlayer from '~/hooks/usePlayer'
import useRoom from '~/hooks/useRoom'
import useRoomCode from '~/hooks/useRoomCode'
import { isRoomOld } from '~/utils/isRoomOld'
import { scrollToTop } from '~/utils/scrollToTop'

export default function RoomPlayer() {
  const { error: roomError, loading: roomLoading, room } = useRoom()
  const { error: playerError, loading: playerLoading, player } = usePlayer()
  const { t } = useTranslation()
  const { loggedIn } = useRoomCode()

  useEffect(scrollToTop, [])

  if (roomLoading || playerLoading) {
    return (
      <Layout loading>
        <Loading />
      </Layout>
    )
  }

  if (roomError || playerError) {
    return (
      <Layout>
        <Error />
      </Layout>
    )
  }

  if (!room) {
    return (
      <Layout>
        <Message type="error">{t('common:unexisting-room')}</Message>
      </Layout>
    )
  }

  if (isRoomOld(room)) {
    return (
      <Layout>
        <Message type="error">{t('common:outdated-room')}</Message>
      </Layout>
    )
  }

  if (!player) {
    return (
      <Layout>
        <Message type="error">
          <div>
            <p>{t('playerId:unexisting-player')}</p>
            <Link
              href={`/room/${room.id}`}
              className="cb-text-link inline-block mt-2 font-medium text-blue-800 underline focus:outline-none focus:shadow-outline"
            >
              {t('playerId:back-to-room')}
            </Link>
          </div>
        </Message>
      </Layout>
    )
  }

  // Without cards, someone joined too late for this game.
  if (!room.readyToPlay || !player.tickets) {
    return (
      <Layout>
        <Loading
          message={t('playerId:room-not-ready')}
          detail={t('playerId:room-not-ready-cards')}
        />
      </Layout>
    )
  }

  const isAdmin = room.adminId === player.id

  if (isAdmin && room.activateAdminCode && !loggedIn) {
    return (
      <Layout type="medium" hideFeedback>
        <Box>
          <RoomCode roomCode={room.code} />
        </Box>
      </Layout>
    )
  }

  const enableStreamerView = room.adminId === player.id && room.streamerView

  return (
    <Layout type="large">
      <BackgroundCellContextProvider
        playNumber={room.timesPlayed}
        playerId={player.id}
        roomId={room.id}
        trackCardOpened={!enableStreamerView}
      >
        <div className="cb-game-title mb-4">
          <Heading textAlign="center" type="h2">
            {t('playerId:title', {
              playerName: player.name,
              roomName: room.name,
            })}
          </Heading>
        </div>
        <GameTable
          key={room.id}
          isAdmin={isAdmin}
          player={player}
          room={room}
        />
        <Confetti type={room.confettiType} />
        <Sounds isAdmin={isAdmin} room={room} />
      </BackgroundCellContextProvider>
    </Layout>
  )
}
