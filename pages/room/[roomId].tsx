import classnames from 'classnames'
import Router from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, useEffect, useState } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Copy from '~/components/Copy'
import DownloadSpreadsheet from '~/components/DownloadSpreadsheet'
import Error from '~/components/Error'
import Heading from '~/components/Heading'
import InputText from '~/components/InputText'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import PlayerSearch from '~/components/PlayerSearch'
import PrefetchPage from '~/components/PrefetchPage'
import { PlayIcon } from '~/components/icons'
import usePlayers from '~/hooks/usePlayers'
import useRoom from '~/hooks/useRoom'
import { getBaseUrl } from '~/utils/getBaseUrl'
import { isRoomOld } from '~/utils/isRoomOld'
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

  if (roomLoading || playersLoading) {
    return (
      <Layout loading>
        <Loading />
      </Layout>
    )
  }

  if (roomError || playersError) {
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

  if (room.locked) {
    return (
      <Layout>
        <Message type="error">{t('common:locked-room')}</Message>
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
        <div className="cb-list border-gray-300 border-t-2 mt-4 -mx-4">
          {matches.map(({ player, index }) => (
            <div
              key={player.id}
              data-testid="player-row"
              className={classnames([
                'cb-list-row cb-player-row',
                'border-b-2 border-gray-300 flex items-center justify-between px-4 py-2',
                player.id === room.adminId && 'cb-player-row--host',
              ])}
            >
              <div className="cb-player-details flex flex-auto flex-wrap items-center">
                <p className="cb-player-name">{player.name}</p>
                {player.id === room.adminId && (
                  <span className="cb-badge border-2 font-medium ml-4 px-2 py-1 text-sm">
                    {t('roomId:is-admin')}
                  </span>
                )}
                <p className="mt-2 text-gray-800 text-sm w-full">
                  {t('common:ticket_other', {
                    ticketId: player.tickets.split(',').join(' & '),
                  })}
                </p>
              </div>
              <div className="cb-player-actions">
                <Button
                  aria-label={t('roomId:play-as', { name: player.name })}
                  color="green"
                  id={`play${index + 1}`}
                  disabled={!room.readyToPlay}
                  onClick={() => {
                    if (!room.id || !player.id) return

                    Router.push(
                      `/room/[roomId]/[playerId]`,
                      `/room/${room.id}/${player.id}`,
                    )
                  }}
                  iconLeft={<PlayIcon />}
                >
                  {t('roomId:play')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Fragment>
    )
  }

  return (
    <Layout>
      <Box>
        <div className="mb-4">
          <Heading textAlign="center" type="h2">
            {t('roomId:title')}
          </Heading>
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
