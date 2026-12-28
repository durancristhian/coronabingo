import firebase from 'firebase/compat/app'
import { useRouter } from 'next/router'
import React, {
  createContext,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { RoomContextData } from '~/interfaces/contexts/Room'
import { RemoteData, REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { Room, RoomBase } from '~/interfaces/models/Room'
import { subscribeToFirestore } from '~/utils/firestoreSubscription'

const RoomContext = createContext<RoomContextData>({
  state: { type: REMOTE_DATA.NOT_ASKED },
  updateRoom: () => void 0,
})

interface Props {
  children: ReactNode
}

type Draft = Partial<RoomBase>

const RoomContextProvider = ({ children }: Props) => {
  const router = useRouter()
  const roomId = router.pathname.startsWith('/room/')
    ? router.query.roomId?.toString()
    : undefined
  const activeRoomId = useRef(roomId)
  activeRoomId.current = roomId
  const isRoomSetup = router.pathname === '/room/[roomId]/admin'
  const [draftsByRoom, setDraftsByRoom] = useState<Record<string, Draft>>({})
  const [state, setState] = useState<RemoteData<Error, Room | null>>({
    type: REMOTE_DATA.NOT_ASKED,
  })

  const updateRoom = (partialRoom: Partial<RoomBase>) => {
    if (
      !roomId ||
      activeRoomId.current !== roomId ||
      state.type !== REMOTE_DATA.SUCCESS ||
      state.data?.id !== roomId
    )
      return
    setDraftsByRoom(drafts => ({
      ...drafts,
      [roomId]: { ...drafts[roomId], ...partialRoom },
    }))
  }

  useEffect(() => {
    if (!roomId) return

    setState({ type: REMOTE_DATA.LOADING })

    return subscribeToFirestore<firebase.firestore.DocumentSnapshot>(
      ({ roomsRef }, next, fail) =>
        roomsRef
          .doc(roomId)
          .onSnapshot({ includeMetadataChanges: true }, next, fail),
      snapshot => {
        if (snapshot.metadata.hasPendingWrites) return
        if (!snapshot.exists) {
          setDraftsByRoom(drafts => ({ ...drafts, [roomId]: {} }))
          setState({
            type: REMOTE_DATA.SUCCESS,
            data: null,
          })

          return
        }

        const roomData = snapshot.data() as RoomBase
        const room = { ...roomData, id: snapshot.id, ref: snapshot.ref }

        setState({ type: REMOTE_DATA.SUCCESS, data: room })
        // Acknowledge saved fields individually; unrelated snapshots must
        // not erase setup choices that have not reached Firestore yet.
        setDraftsByRoom(drafts => ({
          ...drafts,
          [roomId]: Object.fromEntries(
            Object.entries(drafts[roomId] || {}).filter(
              ([key, value]) => roomData[key as keyof RoomBase] !== value,
            ),
          ),
        }))
      },
      error => {
        setState({ type: REMOTE_DATA.FAILURE, error })
        console.error(error)
      },
    )
  }, [roomId])

  // Choices that were not started yet belong to room setup. Every other screen
  // shows the game as it is in Firestore.
  const visibleState = useMemo(() => {
    if (!isRoomSetup || state.type !== REMOTE_DATA.SUCCESS || !state.data) {
      return state
    }

    return {
      ...state,
      data: { ...state.data, ...draftsByRoom[state.data.id] },
    }
  }, [draftsByRoom, isRoomSetup, state])

  return (
    <RoomContext.Provider value={{ state: visibleState, updateRoom }}>
      {children}
    </RoomContext.Provider>
  )
}

export { RoomContext, RoomContextProvider }
