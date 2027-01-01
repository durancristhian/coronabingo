import { useContext } from 'react'
import { RoomCodeContext } from '~/contexts/RoomCode'
import useRoom from '~/hooks/useRoom'

export default function useRoomCode() {
  const { grantedRoomIds, grantAccess } = useContext(RoomCodeContext)
  const { room } = useRoom()

  return {
    loggedIn: !!room && grantedRoomIds.includes(room.id),
    login: () => {
      if (room) grantAccess(room.id)
    },
  }
}
