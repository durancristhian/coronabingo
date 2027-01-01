import { createContext, ReactNode, useState } from 'react'

/** The room whose code this tab entered. A reload forgets it. */
const RoomCodeContext = createContext<{
  grantedRoomId: string | null
  grantAccess: (roomId: string) => void
}>({ grantedRoomId: null, grantAccess: () => undefined })

export function RoomCodeContextProvider({ children }: { children: ReactNode }) {
  const [grantedRoomId, setGrantedRoomId] = useState<string | null>(null)
  return (
    <RoomCodeContext.Provider
      value={{ grantedRoomId, grantAccess: setGrantedRoomId }}
    >
      {children}
    </RoomCodeContext.Provider>
  )
}

export { RoomCodeContext }
