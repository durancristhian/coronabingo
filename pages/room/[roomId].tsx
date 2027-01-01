import Router from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import { Fragment, useEffect, useState } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Copy from '~/components/Copy'
import DownloadSpreadsheet from '~/components/DownloadSpreadsheet'
import Heading from '~/components/Heading'
import HomeLink from '~/components/HomeLink'
import InputText from '~/components/InputText'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import PersonRow from '~/components/PersonRow'
import PlayerSearch from '~/components/PlayerSearch'
import PrefetchPage from '~/components/PrefetchPage'
import { PlayIcon } from '~/components/icons'
import usePlayers from '~/hooks/usePlayers'
import useRoom from '~/hooks/useRoom'
import { getBaseUrl } from '~/utils/getBaseUrl'
import { renderUnavailableRoom } from '~/utils/renderUnavailableRoom'
import { scrollToTop } from '~/utils/scrollToTop'
import { searchPlayers } from '~/utils/searchPlayers'

export default function RoomId() {
  const { error: roomError, loading: roomLoading, room } = useRoom()
  const {
    error: playersError,
    loading: playersLoading,
    players: everyone,
  } = usePlayers()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')

  useEffect(scrollToTop, [])

  const unavailable = renderUnavailableRoom(
    t,
    roomLoading || playersLoading,
    roomError || playersError,
    room,
  )
  if (unavailable || !room) return unavailable

  if (room.locked) {
    return (
      <Layout>
        <Message actions={<HomeLink />} type="error">
          {t('common:locked-room')}
        </Message>
      </Layout>
    )
  }

  // Someone added while the game was starting has no cards until the next one.
  const players = everyone.filter(player => player.tickets)

  const renderPlayers = () => {
    if (!room.readyToPlay) {
      return <Loading message={t('roomId:not-ready')} />
    }

    const matches = searchPlayers(players, search)

    return (
      <Fragment>
        <PrefetchPage route="/room/[roomId]/[playerId]" />
        <Heading type="h3">
          {t('roomId:people', { count: players.length })}
        </Heading>
        <p className="mt-2 text-gray-800 text-sm">
          {t('roomId:list-description')}
        </p>
        <PlayerSearch
          onChange={setSearch}
          results={matches.length}
          value={search}
        />
        <div className="cb-list border-gray-300 border-t-2 mt-4">
          {matches.map(({ player, index }) => (
            <PersonRow
              action={
                <Button
                  aria-label={t('roomId:play-as', { name: player.name })}
                  color="green"
                  id={`play${index + 1}`}
                  onClick={() => {
                    Router.push(
                      `/room/[roomId]/[playerId]`,
                      `/room/${room.id}/${player.id}`,
                    )
                  }}
                  iconLeft={<PlayIcon />}
                >
                  {t('roomId:play')}
                </Button>
              }
              data-testid="player-row"
              isHost={player.id === room.adminId}
              key={player.id}
              name={player.name}
            >
              <p className="mt-2 text-gray-800 text-sm w-full">
                {t('common:ticket_other', {
                  ticketId: player.tickets.split(',').join(' & '),
                })}
              </p>
            </PersonRow>
          ))}
        </div>
      </Fragment>
    )
  }

  return (
    <Layout>
      <Box>
        <div className="mb-4">
          <Heading type="h2">{t('roomId:title')}</Heading>
        </div>
        <InputText
          id="room-name"
          label={t('roomId:room-name')}
          value={room.name}
          readonly
          onFocus={event => event.target.select()}
        />
        <InputText
          id="url"
          label={t('roomId:field-link')}
          value={`${getBaseUrl()}/room/${room.id}`}
          readonly
          onFocus={event => event.target.select()}
        />
        <Copy content={`${getBaseUrl()}/room/${room.id}`} />
        <DownloadSpreadsheet key={room.id} players={players} room={room} />
        <div className="mt-8">{renderPlayers()}</div>
      </Box>
    </Layout>
  )
}
