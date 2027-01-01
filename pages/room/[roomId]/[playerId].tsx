import Link from 'next/link'
import useTranslation from 'next-translate/useTranslation'
import { useEffect } from 'react'
import Box from '~/components/Box'
import { buttonClassName } from '~/components/Button'
import Confetti from '~/components/Confetti'
import ConnectionNotice from '~/components/ConnectionNotice'
import GameTable from '~/components/GameTable'
import Heading from '~/components/Heading'
import { ChevronsLeftIcon } from '~/components/icons'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import NewGame from '~/components/NewGame'
import RoomCode from '~/components/RoomCode'
import Sounds from '~/components/Sounds'
import { BackgroundCellContextProvider } from '~/contexts/BackgroundCell'
import usePlayer from '~/hooks/usePlayer'
import useRoom from '~/hooks/useRoom'
import useRoomCode from '~/hooks/useRoomCode'
import { renderUnavailableRoom } from '~/utils/renderUnavailableRoom'
import { scrollToTop } from '~/utils/scrollToTop'

export default function RoomPlayer() {
  const { error: roomError, loading: roomLoading, room } = useRoom()
  const { error: playerError, loading: playerLoading, player } = usePlayer()
  const { t } = useTranslation()
  const { loggedIn } = useRoomCode()

  useEffect(scrollToTop, [])

  const unavailable = renderUnavailableRoom(
    t,
    roomLoading || playerLoading,
    roomError || playerError,
    room,
  )
  if (unavailable || !room) return unavailable

  if (!player) {
    return (
      <Layout>
        <Message
          actions={
            <Link
              className={buttonClassName('yellow', 'cb-kit-link')}
              href={`/room/${room.id}`}
            >
              <span className="cb-button-content">
                <ChevronsLeftIcon />
                {t('playerId:back-to-room')}
              </span>
            </Link>
          }
          type="error"
        >
          {t('playerId:unexisting-player')}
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

  return (
    <Layout type="large">
      <BackgroundCellContextProvider
        playNumber={room.timesPlayed}
        playerId={player.id}
        roomId={room.id}
      >
        <div className="cb-game-title mb-4">
          <Heading type="h2">
            {t('playerId:title', {
              playerName: player.name,
              roomName: room.name,
            })}
          </Heading>
        </div>
        {/* Another game may start at once: nothing of this one stays open. */}
        <GameTable
          key={`${room.id}:${room.timesPlayed}`}
          isAdmin={isAdmin}
          player={player}
          room={room}
        />
        <ConnectionNotice />
        <NewGame key={room.id} playNumber={room.timesPlayed} />
        <Confetti type={room.confettiType} />
        <Sounds isAdmin={isAdmin} room={room} />
      </BackgroundCellContextProvider>
    </Layout>
  )
}
