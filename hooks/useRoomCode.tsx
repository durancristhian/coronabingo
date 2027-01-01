import { useContext } from 'react'
import { RoomCodeContext } from '~/contexts/RoomCode'
import useRoom from '~/hooks/useRoom'

export default function useRoomCode() {
  const { grantedRoomId, grantAccess } = useContext(RoomCodeContext)
  const { room } = useRoom()

  return {
    loggedIn: !!room && grantedRoomId === room.id,
    login: () => {
      if (room) grantAccess(room.id)
    },
  }
}
