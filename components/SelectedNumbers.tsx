import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment } from 'react'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'

interface Props {
  /** The host records the balls of a physical cage here. */
  editable: boolean
  onSelectNumber: (n: number) => void
  pending?: boolean
  selectedNumbers: number[]
}

export default function SelectedNumbers({
  editable,
  onSelectNumber,
  pending = false,
  selectedNumbers,
}: Props) {
  const { t } = useTranslation()

  return (
    <Fragment>
      {editable && (
        <div className="italic mb-4 text-gray-600 text-xs md:text-sm">
          <p>{t('playerId:no-bingo-spinner-description')}</p>
        </div>
      )}
      <div className="cb-number-board" id="ticket-numbers">
        {TICKET_NUMBERS.map(n => (
          <button
            type="button"
            key={n}
            className={classnames([
              'cb-number-board-cell',
              'cursor-default flex items-center justify-center h-8 text-gray-800',
              'focus:outline-none',
              'duration-150 ease-in-out transition',
              selectedNumbers.includes(n) &&
                'cb-number-board-cell--called bg-green-400 font-medium text-green-800',
              editable && 'cursor-pointer focus:shadow-outline',
            ])}
            disabled={pending}
            onClick={() => editable && onSelectNumber(n)}
          >
            <span className="uppercase">{n}</span>
          </button>
        ))}
      </div>
    </Fragment>
  )
}
