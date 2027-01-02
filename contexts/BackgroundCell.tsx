import { createContext, ReactNode, useEffect, useState } from 'react'
import useTranslation from 'next-translate/useTranslation'
import {
  Background,
  BackgroundCellContextValue,
} from '~/interfaces/contexts/BackgroundCell'
import {
  getPlayerCardOpenedEventParams,
  markPlayerCardOpened,
} from '~/utils/analyticsEvents'
import { DEFAULT_BACKGROUND, findBackground } from '~/utils/backgroundCatalog'
import { logEvent as log } from '~/utils/gtag'

const BackgroundCellContext = createContext<BackgroundCellContextValue>({
  backgroundCell: DEFAULT_BACKGROUND,
  setBackgroundCell: () => false,
})

const readStoredBackgrounds = (): Record<string, unknown> =>
  JSON.parse(window.localStorage.getItem('backgroundCell') || '{}')

interface Props {
  children: ReactNode
  playNumber: number
  playerId: string
  roomId: string
}

const BackgroundCellContextProvider = ({
  children,
  playNumber,
  playerId,
  roomId,
}: Props) => {
  const { lang } = useTranslation()
  const [backgroundCell, setBackgroundCellState] = useState(DEFAULT_BACKGROUND)

  useEffect(() => {
    let selectedBackground = DEFAULT_BACKGROUND

    try {
      selectedBackground = findBackground(readStoredBackgrounds()[playerId])
    } catch {}

    setBackgroundCellState(selectedBackground)

    if (markPlayerCardOpened(roomId, playerId, playNumber)) {
      log(
        'player_card_opened',
        getPlayerCardOpenedEventParams({
          backgroundKey: selectedBackground.key,
          language: lang,
          playNumber,
        }),
      )
    }
  }, [lang, playNumber, playerId, roomId])

  const saveAndSetBackgroundCell = (selectedBackground: Background) => {
    setBackgroundCellState(selectedBackground)

    try {
      const { type, value } = selectedBackground

      window.localStorage.setItem(
        'backgroundCell',
        JSON.stringify({
          ...readStoredBackgrounds(),
          [playerId]: { type, value },
        }),
      )
      return true
    } catch {
      return false
    }
  }

  return (
    <BackgroundCellContext.Provider
      value={{ backgroundCell, setBackgroundCell: saveAndSetBackgroundCell }}
    >
      {children}
    </BackgroundCellContext.Provider>
  )
}

export { BackgroundCellContext, BackgroundCellContextProvider }
