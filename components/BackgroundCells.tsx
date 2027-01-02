import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { useContext } from 'react'
import { CheckIcon } from '~/components/icons'
import { BackgroundCellContext } from '~/contexts/BackgroundCell'
import { Background } from '~/interfaces/contexts/BackgroundCell'
import { getBackgroundSelectedEventParams } from '~/utils/analyticsEvents'
import { getBackgroundCellAppearance } from '~/utils/backgroundCell'
import { BACKGROUNDS } from '~/utils/backgroundCatalog'
import { logEvent as log } from '~/utils/gtag'

export default function BackgroundCells() {
  const { backgroundCell, setBackgroundCell } = useContext(
    BackgroundCellContext,
  )
  const { lang, t } = useTranslation()

  const select = (background: Background) => {
    const changed = backgroundCell.key !== background.key
    const saved = setBackgroundCell(background)

    if (changed && saved) {
      log(
        'background_selected',
        getBackgroundSelectedEventParams({
          backgroundKey: background.key,
          language: lang,
        }),
      )
    }
  }

  const options = BACKGROUNDS.map(background => ({
    background,
    label: t(`playerId:backgrounds.${background.key}`),
  })).sort((a, b) => a.label.localeCompare(b.label, lang))

  return (
    <div className="mt-4">
      {options.map(({ background, label }) => {
        const appearance = getBackgroundCellAppearance(background)
        const isActive = backgroundCell.key === background.key

        return (
          <button
            key={background.key}
            type="button"
            aria-pressed={isActive}
            className={classnames([
              'cb-background-option',
              'flex items-center justify-between w-full',
              'duration-150 ease-in-out transition',
              isActive && 'bg-green-200',
            ])}
            onClick={() => select(background)}
          >
            <div
              className={classnames([
                'cb-background-option-preview',
                'bg-center bg-contain bg-no-repeat flex-shrink-0 w-16',
                appearance.className,
              ])}
              style={appearance.style}
            ></div>
            <div className="flex flex-auto items-center mx-4">
              <p className="text-left">{label}</p>
            </div>
            <div className="mr-4">
              {isActive && <CheckIcon className="text-xl" />}
            </div>
          </button>
        )
      })}
    </div>
  )
}
