import { useContext } from 'react'
import { RoomContext } from '~/contexts/Room'
import { REMOTE_DATA } from '~/interfaces/custom/RemoteData'

export default function useRoom() {
  const { outdated, saving, state, updateRoom } = useContext(RoomContext)

  return {
    error: state.type === REMOTE_DATA.FAILURE,
    loading:
      state.type === REMOTE_DATA.NOT_ASKED ||
      state.type === REMOTE_DATA.LOADING,
    outdated,
    room: state.type === REMOTE_DATA.SUCCESS ? state.data : null,
    saving,
    updateRoom,
  }
}
