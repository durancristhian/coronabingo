import Router, { useRouter } from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, useEffect, useRef, useState } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Checkbox from '~/components/Checkbox'
import Copy from '~/components/Copy'
import Error from '~/components/Error'
import GameInProgress from '~/components/GameInProgress'
import Heading from '~/components/Heading'
import InputText from '~/components/InputText'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import Players from '~/components/Players'
import PrefetchPage from '~/components/PrefetchPage'
import RoomCodeCell from '~/components/RoomCodeCell'
import Select from '~/components/Select'
import { PlayIcon } from '~/components/icons'
import useEasterEgg from '~/hooks/useEasterEgg'
import usePlayers from '~/hooks/usePlayers'
import useRoom from '~/hooks/useRoom'
import useToast from '~/hooks/useToast'
import { Emojis } from '~/interfaces/custom/Emojis'
import { SetupChoices } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import setupApi, { GameInProgressError } from '~/models/setup'
import ticketsMetadata from '~/public/tickets-metadata.json'
import { getRoomStartedEventParams } from '~/utils/analyticsEvents'
import { getBaseUrl } from '~/utils/getBaseUrl'
import { isRoomOld } from '~/utils/isRoomOld'
import { rememberPreparedRoom } from '~/utils/preparedRooms'
import { scrollToTop } from '~/utils/scrollToTop'
import { shuffleTickets } from '~/utils/shuffleTickets'
import { logEvent as log } from '~/utils/gtag'

/** After this, leave for the room even if its start has not arrived here. */
const START_ARRIVAL_TIMEOUT = 3000

interface PendingStart {
  onArrival: () => void
}

export default function RoomAdmin() {
  const { lang, t } = useTranslation()
  const {
    error: playersError,
    loading: playersLoading,
    adding,
    addPlayer,
    notAdded,
    players,
    removePlayer,
  } = usePlayers()
  const {
    error: roomError,
    loading: roomLoading,
    room,
    saving,
    updateRoom,
  } = useRoom()
  const router = useRouter()
  const activeRoomId = useRef<string | undefined>(undefined)
  activeRoomId.current = router.query.roomId?.toString()
  const mounted = useRef(false)
  const pendingStarts = useRef(new Map<string, PendingStart>())
  const [pendingRooms, setPendingRooms] = useState(new Set<string>())
  const inProgress = !!room && pendingRooms.has(room.id)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const playersBusy = useRef(new Set<string>())
  const [playersPendingRooms, setPlayersPendingRooms] = useState(
    new Set<string>(),
  )
  const playersPending = !!room && playersPendingRooms.has(room.id)
  const { createToast, dismissToast, updateToast } = useToast()
  const { isActive, incrementInteractions } = useEasterEgg('useRoomExperiments')

  useEffect(scrollToTop, [])

  const isSaving = !!adding.length || playersPending || saving

  useEffect(() => {
    if (!isSaving) return
    // The browser asks before leaving: the change being saved would be lost.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)

    return () => window.removeEventListener('beforeunload', warn)
  }, [isSaving])

  const roomId = room?.id

  useEffect(() => {
    if (roomId) rememberPreparedRoom(roomId)
  }, [roomId])

  useEffect(() => {
    if (room?.readyToPlay) pendingStarts.current.get(room.id)?.onArrival()
  }, [room])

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

  // This screen's own start keeps the form until it leaves for the room.
  if (room.readyToPlay && !inProgress) {
    return (
      <Layout>
        <GameInProgress notAdded={notAdded} room={room} />
      </Layout>
    )
  }

  // Another device may have removed whoever was chosen.
  const host = players.find(player => player.id === room.adminId)

  const choose = (choices: SetupChoices) => {
    updateRoom(choices, setupApi.saveChoices).catch(error => {
      // The screen already explains that a game started.
      if (error instanceof GameInProgressError) return
      createToast('admin:error', 'error')
    })
  }

  const submitRoom = async () => {
    if (
      activeRoomId.current !== room.id ||
      pendingStarts.current.has(room.id) ||
      playersBusy.current.has(room.id)
    )
      return

    const operation: PendingStart = { onArrival: () => undefined }
    const arrival = new Promise<void>(resolve => {
      operation.onArrival = resolve
    })
    pendingStarts.current.set(room.id, operation)
    setPendingRooms(new Set(pendingStarts.current.keys()))
    const ownsCompletion = () =>
      mounted.current &&
      activeRoomId.current === room.id &&
      pendingStarts.current.get(room.id) === operation

    const toastId = createToast('admin:saving', 'information')

    try {
      await roomApi.startGame(room, players, shuffleTickets())

      if (!ownsCompletion()) {
        dismissToast(toastId)
        return
      }

      log(
        'room_started',
        getRoomStartedEventParams({
          createdAt: room.date.toDate(),
          hideNumbersMeaning: room.hideNumbersMeaning,
          language: lang,
          playNumber: room.timesPlayed,
          playerCount: players.length,
          usesOnlineSpinner: room.bingoSpinner,
        }),
      )

      // Saving can be confirmed before the started room arrives here. Until
      // then, the room page would say that it is still being prepared.
      await Promise.race([
        arrival,
        new Promise(resolve => setTimeout(resolve, START_ARRIVAL_TIMEOUT)),
      ])

      if (!ownsCompletion()) {
        dismissToast(toastId)
        return
      }

      updateToast('admin:success', 'success', toastId, 2000)

      await Router.push('/room/[roomId]', `/room/${room.id}`)
    } catch (e) {
      // Another device started first: this screen changes on its own.
      if (!ownsCompletion() || e instanceof GameInProgressError) {
        dismissToast(toastId)
        return
      }
      updateToast('admin:error', 'error', toastId)
    } finally {
      // Settle only this room's operation, even after navigation or a revisit.
      if (pendingStarts.current.get(room.id) === operation) {
        pendingStarts.current.delete(room.id)
        if (mounted.current) {
          setPendingRooms(new Set(pendingStarts.current.keys()))
        }
      }
    }
  }

  return (
    <Layout>
      <PrefetchPage route="/room/[roomId]" />
      <Box>
        <div className="mb-4">
          <Heading textAlign="center" type="h2">
            {/* Hidden extra: announcing it as a control would only mislead. */}
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
            <span id="room-title" onClick={incrementInteractions}>
              {t('admin:title')}
            </span>
          </Heading>
        </div>
        <Fragment>
          <InputText
            id="room-name"
            label={t('admin:field-name')}
            value={room.name}
            readonly
            onFocus={event => event.target.select()}
          />
          <InputText
            hint={t('admin:field-link-hint')}
            id="url"
            label={t('admin:field-link')}
            value={`${getBaseUrl()}/room/${room.id}`}
            readonly
            onFocus={event => event.target.select()}
          />
          <Copy content={`${getBaseUrl()}/room/${room.id}`} />
          <Players
            adding={adding}
            addPlayer={addPlayer}
            key={room.id}
            isFormDisabled={inProgress || playersPending}
            onPendingChange={pending => {
              if (pending) playersBusy.current.add(room.id)
              else playersBusy.current.delete(room.id)
              setPlayersPendingRooms(new Set(playersBusy.current))
            }}
            notAdded={notAdded}
            players={players}
            room={room}
            removePlayer={removePlayer}
          />
          <div className="mt-4">
            <Select
              disabled={!players.length || inProgress || playersPending}
              hint={t('admin:players.field-admin-hint')}
              id="adminId"
              label={t('admin:players.field-admin')}
              onChange={value => choose({ adminId: value })}
              options={players}
              value={host?.id || ''}
            />
          </div>
          <div className="mt-4">
            <Checkbox
              hint={t('admin:field-bingo-spinner-hint')}
              id="bingo-spinner"
              label={t('admin:field-bingo-spinner')}
              onChange={value => {
                choose({ bingoSpinner: value })
              }}
              value={room.bingoSpinner}
              disabled={inProgress || playersPending}
            />
          </div>
          <div className="mt-4">
            <Checkbox
              hint={t('admin:field-hide-dreams-hint')}
              id="hide-numbers-meaning"
              label={t('admin:field-hide-dreams')}
              onChange={value => {
                choose({ hideNumbersMeaning: value })
              }}
              value={room.hideNumbersMeaning}
              disabled={inProgress || playersPending}
            />
          </div>
          {isActive && (
            <Fragment>
              <div className="mt-4">
                <Checkbox
                  hint={t('admin:field-admin-code-hint')}
                  id="activate-admin-code"
                  label={t('admin:field-admin-code')}
                  onChange={value => {
                    choose({ activateAdminCode: value })
                  }}
                  value={room.activateAdminCode}
                  disabled={inProgress || playersPending}
                />
              </div>
              {room.activateAdminCode && (
                <div className="mt-4">
                  <p>{t('admin:room-code')}</p>
                  <div className="flex flex-wrap justify-between mt-1">
                    {room.code.split(',').map((emoji, index) => {
                      return (
                        <RoomCodeCell
                          highlighted
                          emoji={emoji as keyof Emojis}
                          index={index}
                          isChecked={false}
                          key={index}
                          onClick={() => void 0}
                        />
                      )
                    })}
                  </div>
                </div>
              )}
            </Fragment>
          )}
          <div className="mt-8">
            <Button
              aria-label={t('admin:field-submit')}
              color="green"
              id="configure-room"
              className="w-full"
              disabled={
                !host ||
                players.length < 2 ||
                players.length > ticketsMetadata.maxPlayers ||
                !!adding.length ||
                inProgress ||
                playersPending
              }
              onClick={submitRoom}
              iconLeft={<PlayIcon />}
            >
              {t('admin:field-submit')}
            </Button>
          </div>
        </Fragment>
      </Box>
    </Layout>
  )
}
