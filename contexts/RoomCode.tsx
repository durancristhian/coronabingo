import { createContext, ReactNode, useState } from 'react'

/** The rooms whose code this tab entered. A reload forgets them. */
const RoomCodeContext = createContext<{
  grantedRoomIds: string[]
  grantAccess: (roomId: string) => void
}>({ grantedRoomIds: [], grantAccess: () => undefined })

export function RoomCodeContextProvider({ children }: { children: ReactNode }) {
  const [grantedRoomIds, setGrantedRoomIds] = useState<string[]>([])
  return (
    <RoomCodeContext.Provider
      value={{
        grantedRoomIds,
        grantAccess: roomId => setGrantedRoomIds(ids => [...ids, roomId]),
      }}
    >
      {children}
    </RoomCodeContext.Provider>
  )
}

export { RoomCodeContext }
