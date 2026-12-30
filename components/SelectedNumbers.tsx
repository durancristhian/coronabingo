import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment } from 'react'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

interface Props {
  /** With it, the host records the balls of a physical cage here. */
  onSelectNumber?: (n: number) => void
  selectedNumbers: number[]
}

export default function SelectedNumbers({
  onSelectNumber,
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

  if (!onSelectNumber) {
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
      <div className="mb-4 text-gray-600 text-sm">
        <p>{t('playerId:no-bingo-spinner-description')}</p>
      </div>
      <div className="cb-number-board" id="ticket-numbers">
        {TICKET_NUMBERS.map(n => (
          <button
            type="button"
            key={n}
            aria-pressed={selectedNumbers.includes(n)}
            className={cellClassName(selectedNumbers.includes(n))}
            onClick={() => onSelectNumber(n)}
            onKeyDown={ignoreHeldEnter}
          >
            <span className="cb-number-board-number">{n}</span>
          </button>
        ))}
      </div>
    </Fragment>
  )
}
