import Link from 'next/link'
import useTranslation from 'next-translate/useTranslation'
import { useEffect } from 'react'
import Box from '~/components/Box'
import ButtonLink from '~/components/ButtonLink'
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
import { BackgroundCellContextProvider } from '~/contexts/BackgroundCell'
import usePlayer from '~/hooks/usePlayer'
import useRoom from '~/hooks/useRoom'
import useRoomCode from '~/hooks/useRoomCode'
import { hasHostConfetti } from '~/utils/hostConfetti'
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
            <ButtonLink
              as={Link}
              color="yellow"
              href={`/room/${room.id}`}
              iconLeft={<ChevronsLeftIcon />}
            >
              {t('playerId:back-to-room')}
            </ButtonLink>
          }
          type="error"
        >
          {t('playerId:unexisting-player')}
        </Message>
      </Layout>
    )
  }

  const greeting = (
    <Heading type="h2">
      {t('playerId:title', { playerName: player.name, roomName: room.name })}
    </Heading>
  )

  // Without cards, someone joined too late for this game.
  if (!room.readyToPlay || !player.tickets) {
    return (
      <Layout>
        <Box>
          {greeting}
          <div className="mt-6">
            <Loading
              message={t('playerId:room-not-ready')}
              detail={t('playerId:room-not-ready-cards')}
            />
          </div>
        </Box>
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
    <Layout isGame type="large">
      <BackgroundCellContextProvider
        playNumber={room.timesPlayed}
        playerId={player.id}
        roomId={room.id}
      >
        <div className="cb-game-title">{greeting}</div>
        {/* Another game may start at once: nothing of this one stays open. */}
        <GameTable
          key={`${room.id}:${room.timesPlayed}`}
          isAdmin={isAdmin}
          player={player}
          room={room}
        />
        <ConnectionNotice />
        <NewGame key={room.id} playNumber={room.timesPlayed} />
        {hasHostConfetti(room) && <Confetti />}
      </BackgroundCellContextProvider>
    </Layout>
  )
}
