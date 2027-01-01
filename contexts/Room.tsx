import firebase from 'firebase/compat/app'
import { useRouter } from 'next/router'
import {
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
import { isSettled } from '~/utils/isSettled'

const RoomContext = createContext<RoomContextData>({
  outdated: false,
  saving: false,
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
  // Choices show at once, and stay until a snapshot has them.
  const [choicesByRoom, setChoicesByRoom] = useState<
    Record<string, SetupChoices>
  >({})
  const unsavedByRoom = useRef(new Map<string, SetupChoices>())
  const savedAtByRoom = useRef(new Map<string, number>())
  const writingByRoom = useRef(new Map<string, SetupChoices>())
  const [savingRooms, setSavingRooms] = useState<Record<string, boolean>>({})
  const [outdated, setOutdated] = useState(false)
  const [state, setState] = useState<RemoteData<Room | null>>({
    type: REMOTE_DATA.NOT_ASKED,
  })

  const updateRoom: RoomContextData['updateRoom'] = async (choices, save) => {
    if (
      !roomId ||
      state.type !== REMOTE_DATA.SUCCESS ||
      state.data?.id !== roomId
    )
      return
    const room = state.data
    const unsaved = () => unsavedByRoom.current.get(roomId) || {}
    unsavedByRoom.current.set(roomId, { ...unsaved(), ...choices })
    setChoicesByRoom(previous => ({
      ...previous,
      [roomId]: { ...previous[roomId], ...choices },
    }))
    // One write at a time: two in parallel could end in the older choice.
    if (writingByRoom.current.has(roomId)) return
    setSavingRooms(previous => ({ ...previous, [roomId]: true }))
    try {
      while (Object.keys(unsaved()).length) {
        const saved = unsaved()
        writingByRoom.current.set(roomId, saved)
        await save(room, saved)
        savedAtByRoom.current.set(roomId, Date.now())
        unsavedByRoom.current.set(
          roomId,
          Object.fromEntries(
            Object.entries(unsaved()).filter(
              ([key, value]) => saved[key as keyof SetupChoices] !== value,
            ),
          ),
        )
      }
    } catch (error) {
      unsavedByRoom.current.delete(roomId)
      setChoicesByRoom(previous => ({ ...previous, [roomId]: {} }))
      throw error
    } finally {
      writingByRoom.current.delete(roomId)
      setSavingRooms(previous => ({ ...previous, [roomId]: false }))
    }
  }

  useEffect(() => {
    if (!roomId) return

    setOutdated(false)
    setState({ type: REMOTE_DATA.LOADING })

    return subscribeToFirestore<firebase.firestore.DocumentSnapshot>(
      ({ roomsRef }, next, fail) =>
        roomsRef
          .doc(roomId)
          .onSnapshot({ includeMetadataChanges: true }, next, fail),
      snapshot => {
        setOutdated(snapshot.metadata.fromCache)
        if (snapshot.metadata.hasPendingWrites) return
        if (!snapshot.exists) {
          // Missing from the local copy is not missing from the server.
          if (snapshot.metadata.fromCache) return

          setState({
            type: REMOTE_DATA.SUCCESS,
            data: null,
          })

          return
        }

        const roomData = snapshot.data() as RoomBase
        const room = { ...roomData, id: snapshot.id, ref: snapshot.ref }

        setState({ type: REMOTE_DATA.SUCCESS, data: room })
        if (snapshot.metadata.fromCache) return
        const unsaved = unsavedByRoom.current.get(roomId) || {}
        const writing = writingByRoom.current.get(roomId) || {}
        const isShown = ([key, value]: [string, unknown]) => {
          const choice = key as keyof SetupChoices
          // Its write has not begun: a match is only the value before it.
          if (choice in unsaved && writing[choice] !== value) return true
          return (
            roomData[choice] !== value &&
            (choice in unsaved ||
              !isSettled(savedAtByRoom.current.get(roomId) || 0))
          )
        }
        setChoicesByRoom(previous => ({
          ...previous,
          [roomId]: Object.fromEntries(
            Object.entries(previous[roomId] || {}).filter(isShown),
          ),
        }))
      },
      error => {
        setState({ type: REMOTE_DATA.FAILURE })
        console.error(error)
      },
    )
  }, [roomId])

  const visibleState = useMemo(() => {
    if (state.type !== REMOTE_DATA.SUCCESS || !state.data) return state

    return {
      ...state,
      data: { ...state.data, ...choicesByRoom[state.data.id] },
    }
  }, [choicesByRoom, state])

  return (
    <RoomContext.Provider
      value={{
        outdated,
        saving: !!roomId && !!savingRooms[roomId],
        state: visibleState,
        updateRoom,
      }}
    >
      {children}
    </RoomContext.Provider>
  )
}

export { RoomContext, RoomContextProvider }
