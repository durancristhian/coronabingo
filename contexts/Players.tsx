import firebase from 'firebase/compat/app'
import { useRouter } from 'next/router'
import React, { createContext, ReactNode, useEffect, useState } from 'react'
import { PlayersContextData } from '~/interfaces/contexts/Players'
import { RemoteData, REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { Player, PlayerBase } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { subscribeToFirestore } from '~/utils/firestoreSubscription'

const playerListRoutes = ['/room/[roomId]', '/room/[roomId]/admin']

const PlayersContext = createContext<PlayersContextData>({
  adding: [],
  addPlayer: async () => undefined,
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

const byName = (a: Player, b: Player) => a.name.localeCompare(b.name)

// Loaded when used, so the homepage does not download Firestore.
const loadModels = async () => {
  const [player, setup] = await Promise.all([
    import('~/models/player'),
    import('~/models/setup'),
  ])
  return { playerApi: player.default, setupApi: setup.default }
}

const PlayersContextProvider = ({ children }: Props) => {
  const router = useRouter()
  const roomId = router.query.roomId?.toString()
  const shouldListenToPlayers = playerListRoutes.includes(router.pathname)
  const [additions, setAdditions] = useState<Record<string, Player[]>>({})
  const [scopedState, setScopedState] = useState<ScopedPlayersState>({
    state: { type: REMOTE_DATA.NOT_ASKED },
  })

  // Firestore confirms a change before its snapshot arrives: apply it now, and
  // the next snapshot replaces the list anyway.
  const changeSavedPlayers = (
    ownerRoomId: string,
    change: (players: Player[]) => Player[],
  ) =>
    setScopedState(previous =>
      previous.roomId === ownerRoomId &&
      previous.state.type === REMOTE_DATA.SUCCESS
        ? {
            ...previous,
            state: { ...previous.state, data: change(previous.state.data) },
          }
        : previous,
    )

  const addPlayer = async (room: Room, name: string) => {
    const { playerApi, setupApi } = await loadModels()
    const player = playerApi.createPlayer(room, name)
    const isOther = (item: Player) => item.id !== player.id

    setAdditions(previous => ({
      ...previous,
      [room.id]: [...(previous[room.id] || []), player],
    }))
    try {
      await setupApi.addPlayer(room, player)
      changeSavedPlayers(room.id, players =>
        [...players.filter(isOther), player].sort(byName),
      )
    } finally {
      setAdditions(previous => ({
        ...previous,
        [room.id]: (previous[room.id] || []).filter(isOther),
      }))
    }
  }

  const removePlayer = async (room: Room, player: Player) => {
    const { setupApi } = await loadModels()
    await setupApi.removePlayer(room, player)
    changeSavedPlayers(room.id, players =>
      players.filter(item => item.id !== player.id),
    )
  }

  useEffect(() => {
    if (!roomId || !shouldListenToPlayers) {
      return
    }

    setScopedState(previousState =>
      previousState.roomId === roomId
        ? previousState
        : { roomId, state: { type: REMOTE_DATA.LOADING } },
    )

    return subscribeToFirestore<firebase.firestore.QuerySnapshot>(
      ({ roomsRef }, next, fail) =>
        roomsRef
          .doc(roomId)
          .collection('players')
          .onSnapshot({ includeMetadataChanges: true }, next, fail),
      snapshot => {
        if (snapshot.metadata.hasPendingWrites) return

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
          .sort(byName)

        setScopedState({
          roomId,
          state: { type: REMOTE_DATA.SUCCESS, data: players },
        })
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

  const state =
    roomId && shouldListenToPlayers && scopedState.roomId === roomId
      ? scopedState.state
      : { type: REMOTE_DATA.NOT_ASKED as const }
  const saved = state.type === REMOTE_DATA.SUCCESS ? state.data : []
  const adding = ((roomId && additions[roomId]) || []).filter(
    player => !saved.some(item => item.id === player.id),
  )

  return (
    <PlayersContext.Provider value={{ adding, addPlayer, removePlayer, state }}>
      {children}
    </PlayersContext.Provider>
  )
}

export { PlayersContext, PlayersContextProvider }
