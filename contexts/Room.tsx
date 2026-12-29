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
import { Room, RoomBase, SetupChoices } from '~/interfaces/models/Room'
import { subscribeToFirestore } from '~/utils/firestoreSubscription'

const RoomContext = createContext<RoomContextData>({
  state: { type: REMOTE_DATA.NOT_ASKED },
  updateRoom: async () => undefined,
})

interface Props {
  children: ReactNode
}

const RoomContextProvider = ({ children }: Props) => {
  const router = useRouter()
  const roomId = router.pathname.startsWith('/room/')
    ? router.query.roomId?.toString()
    : undefined
  const activeRoomId = useRef(roomId)
  activeRoomId.current = roomId
  // Choices show at once and leave this list when Firestore has them.
  const unsavedByRoom = useRef(new Map<string, SetupChoices>())
  const saving = useRef(new Set<string>())
  const [unsaved, setUnsaved] = useState<Record<string, SetupChoices>>({})
  const [state, setState] = useState<RemoteData<Error, Room | null>>({
    type: REMOTE_DATA.NOT_ASKED,
  })

  const setUnsavedChoices = (ownerRoomId: string, choices: SetupChoices) => {
    unsavedByRoom.current.set(ownerRoomId, choices)
    setUnsaved(previous => ({ ...previous, [ownerRoomId]: choices }))
  }

  const updateRoom = async (choices: SetupChoices) => {
    if (
      !roomId ||
      activeRoomId.current !== roomId ||
      state.type !== REMOTE_DATA.SUCCESS ||
      state.data?.id !== roomId
    )
      return
    const room = state.data
    const pending = () => unsavedByRoom.current.get(roomId) || {}
    setUnsavedChoices(roomId, { ...pending(), ...choices })
    // One write at a time: two in parallel could end in the older choice.
    if (saving.current.has(roomId)) return
    saving.current.add(roomId)
    try {
      // Loaded when used, so the homepage does not download Firestore.
      const { default: setupApi } = await import('~/models/setup')
      while (Object.keys(pending()).length) {
        const saved = pending()
        await setupApi.saveChoices(room, saved)
        setState(previous =>
          previous.type === REMOTE_DATA.SUCCESS && previous.data?.id === roomId
            ? { ...previous, data: { ...previous.data, ...saved } }
            : previous,
        )
        setUnsavedChoices(
          roomId,
          Object.fromEntries(
            Object.entries(pending()).filter(
              ([key, value]) => saved[key as keyof SetupChoices] !== value,
            ),
          ),
        )
      }
    } catch (error) {
      setUnsavedChoices(roomId, {})
      throw error
    } finally {
      saving.current.delete(roomId)
    }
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
          setState({
            type: REMOTE_DATA.SUCCESS,
            data: null,
          })

          return
        }

        const roomData = snapshot.data() as RoomBase
        const room = { ...roomData, id: snapshot.id, ref: snapshot.ref }

        setState({ type: REMOTE_DATA.SUCCESS, data: room })
      },
      error => {
        setState({ type: REMOTE_DATA.FAILURE, error })
        console.error(error)
      },
    )
  }, [roomId])

  const visibleState = useMemo(() => {
    if (state.type !== REMOTE_DATA.SUCCESS || !state.data) return state

    return { ...state, data: { ...state.data, ...unsaved[state.data.id] } }
  }, [state, unsaved])

  return (
    <RoomContext.Provider value={{ state: visibleState, updateRoom }}>
      {children}
    </RoomContext.Provider>
  )
}

export { RoomContext, RoomContextProvider }
