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

  const cellClassName = (called: boolean) =>
    classnames([
      'cb-number-board-cell',
      'flex items-center justify-center h-8',
      'duration-150 ease-in-out transition',
      called && 'cb-number-board-cell--called font-medium',
    ])

  if (!editable) {
    return (
      <ol className="cb-number-board" id="ticket-numbers">
        {TICKET_NUMBERS.map(n => {
          const called = selectedNumbers.includes(n)

          return (
            <li key={n} className={cellClassName(called)}>
              <span className="cb-number-board-number">{n}</span>
              {called && (
                <span className="visually-hidden">
                  {' '}
                  {t('playerId:number-is-called')}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    )
  }

  return (
    <Fragment>
      <div className="italic mb-4 text-gray-600 text-xs md:text-sm">
        <p>{t('playerId:no-bingo-spinner-description')}</p>
      </div>
      <div className="cb-number-board" id="ticket-numbers">
        {TICKET_NUMBERS.map(n => (
          <button
            type="button"
            key={n}
            aria-pressed={selectedNumbers.includes(n)}
            className={cellClassName(selectedNumbers.includes(n))}
            disabled={pending}
            onClick={() => onSelectNumber(n)}
          >
            <span className="cb-number-board-number">{n}</span>
          </button>
        ))}
      </div>
    </Fragment>
  )
}
