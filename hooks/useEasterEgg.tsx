import { useContext, useState } from 'react'
import { FlagsContext } from '~/contexts/Flags'
import { Flags } from '~/interfaces/contexts/Flags'

export default function useEasterEgg(name: keyof Flags) {
  const [interactions, setInteractions] = useState(0)
  const { flags, toggle } = useContext(FlagsContext)

  const incrementInteractions = () => {
    setInteractions(interactions + 1)
    if (interactions === 6) toggle(name)
  }

  return { isActive: flags[name], incrementInteractions }
}
