import React, { createContext, ReactNode, useReducer } from 'react'
import { Flags, FlagsContextData } from '~/interfaces/contexts/Flags'

const defaultState = {
  extraSounds: false,
  useRoomExperiments: false,
}

const FlagsContext = createContext<FlagsContextData>({
  flags: defaultState,
  toggle: () => void 0,
})

const reducer = (state: Flags, name: keyof Flags): Flags => ({
  ...state,
  [name]: !state[name],
})

interface Props {
  children: ReactNode
}

const FlagsContextProvider = ({ children }: Props) => {
  const [flags, toggle] = useReducer(reducer, defaultState)

  return (
    <FlagsContext.Provider value={{ flags, toggle }}>
      {children}
    </FlagsContext.Provider>
  )
}

export { FlagsContext, FlagsContextProvider }
