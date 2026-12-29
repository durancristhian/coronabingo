import firebase from 'firebase/compat/app'
import { useRouter } from 'next/router'
import React, { createContext, ReactNode, useEffect, useState } from 'react'
import { PlayersContextData, SavePlayer } from '~/interfaces/contexts/Players'
import { RemoteData, REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { Player, PlayerBase } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { subscribeToFirestore } from '~/utils/firestoreSubscription'
import { isSettled } from '~/utils/isSettled'

const playerListRoutes = ['/room/[roomId]', '/room/[roomId]/admin']

const PlayersContext = createContext<PlayersContextData>({
  adding: [],
  addPlayer: async () => undefined,
  notAdded: [],
  removePlayer: async () => undefined,
  state: { type: REMOTE_DATA.NOT_ASKED },
})

interface Props {
  children: ReactNode
}

interface ScopedPlayersState {
  roomId?: string
  state: RemoteData<Error, Player[]>
}

const notAsked: ScopedPlayersState = { state: { type: REMOTE_DATA.NOT_ASKED } }

/** Someone added here whom no snapshot has shown yet. */
interface Addition {
  player: Player
  savedAt?: number
}

const PlayersContextProvider = ({ children }: Props) => {
  const router = useRouter()
  const roomId = router.query.roomId?.toString()
  const shouldListenToPlayers = playerListRoutes.includes(router.pathname)
  const [additions, setAdditions] = useState<Record<string, Addition[]>>({})
  const [failures, setFailures] = useState<Record<string, string[]>>({})
  const [removedIds, setRemovedIds] = useState<string[]>([])
  const [scopedState, setScopedState] = useState<ScopedPlayersState>(notAsked)

  const changeAdditions = (
    ownerRoomId: string,
    change: (additions: Addition[]) => Addition[],
  ) =>
    setAdditions(previous => ({
      ...previous,
      [ownerRoomId]: change(previous[ownerRoomId] || []),
    }))

  const changeFailures = (
    ownerRoomId: string,
    change: (names: string[]) => string[],
  ) =>
    setFailures(previous => ({
      ...previous,
      [ownerRoomId]: change(previous[ownerRoomId] || []),
    }))

  const addPlayer = async (room: Room, player: Player, save: SavePlayer) => {
    changeFailures(room.id, names => names.filter(name => name !== player.name))
    changeAdditions(room.id, items => [...items, { player }])
    try {
      await save(room, player)
      changeAdditions(room.id, items =>
        items.map(item =>
          item.player.id === player.id
            ? { ...item, savedAt: Date.now() }
            : item,
        ),
      )
    } catch (error) {
      changeAdditions(room.id, items =>
        items.filter(item => item.player.id !== player.id),
      )
      changeFailures(room.id, names => [...names, player.name])
      throw error
    }
  }

  const removePlayer = async (room: Room, player: Player, save: SavePlayer) => {
    await save(room, player)
    // Nobody gets this id again, so an old snapshot cannot bring them back.
    setRemovedIds(ids => [...ids, player.id])
  }

  useEffect(() => {
    if (!roomId || !shouldListenToPlayers) {
      // Coming back starts loading, not with the previous list.
      setScopedState(notAsked)
      return
    }

    // An earlier list may miss changes made while nothing was listening.
    setScopedState({ roomId, state: { type: REMOTE_DATA.LOADING } })

    return subscribeToFirestore<firebase.firestore.QuerySnapshot>(
      ({ roomsRef }, next, fail) =>
        roomsRef
          .doc(roomId)
          .collection('players')
          .onSnapshot({ includeMetadataChanges: true }, next, fail),
      snapshot => {
        const { fromCache, hasPendingWrites } = snapshot.metadata
        if (hasPendingWrites) return

        const players = snapshot.docs
          .filter(p => p.exists)
          .map(p => {
            const playerData = p.data() as PlayerBase

            return {
              ...playerData,
              id: p.id,
              ref: p.ref,
            }
          })

        setScopedState(previous =>
          // Without connection, the cache knows less than the list on screen.
          fromCache &&
          previous.roomId === roomId &&
          previous.state.type === REMOTE_DATA.SUCCESS
            ? previous
            : { roomId, state: { type: REMOTE_DATA.SUCCESS, data: players } },
        )
        if (fromCache) return
        changeAdditions(roomId, items =>
          items.filter(
            ({ player, savedAt }) =>
              !players.some(p => p.id === player.id) &&
              (!savedAt || !isSettled(savedAt)),
          ),
        )
      },
      error => {
        setScopedState({
          roomId,
          state: { type: REMOTE_DATA.FAILURE, error },
        })
        console.error(error)
      },
    )
  }, [roomId, shouldListenToPlayers])

  let state: RemoteData<Error, Player[]> =
    roomId && shouldListenToPlayers && scopedState.roomId === roomId
      ? scopedState.state
      : { type: REMOTE_DATA.NOT_ASKED }
  const listed = state.type === REMOTE_DATA.SUCCESS ? state.data : []
  const unlisted = ((roomId && additions[roomId]) || []).filter(
    ({ player }) => !listed.some(item => item.id === player.id),
  )
  if (state.type === REMOTE_DATA.SUCCESS) {
    const saved = unlisted.filter(({ savedAt }) => savedAt)
    state = {
      ...state,
      data: [...listed, ...saved.map(({ player }) => player)]
        .filter(player => !removedIds.includes(player.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }
  }

  return (
    <PlayersContext.Provider
      value={{
        adding: unlisted
          .filter(({ savedAt }) => !savedAt)
          .map(({ player }) => player),
        addPlayer,
        notAdded: (roomId && failures[roomId]) || [],
        removePlayer,
        state,
      }}
    >
      {children}
    </PlayersContext.Provider>
  )
}

export { PlayersContext, PlayersContextProvider }
