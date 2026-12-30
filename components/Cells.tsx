import classnames from 'classnames'
import React, { Fragment } from 'react'
import EmptyCell from '~/components/EmptyCell'
import { TicketNumbers } from '~/interfaces/custom/Ticket'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

interface Props {
  ticketNumbers: TicketNumbers
  selectedNumbers: number[]
  onSelectNumber: (ns: number[]) => void
}

export default function Cells({
  ticketNumbers = [],
  selectedNumbers = [],
  onSelectNumber,
}: Props) {
  const toggleNumber = (n: number) => {
    onSelectNumber(
      selectedNumbers.includes(n)
        ? selectedNumbers.filter(number => number !== n)
        : [...selectedNumbers, n],
    )
  }

  const handleClick = (number: number) => {
    if (number) {
      toggleNumber(number)
    }
  }

  return (
    <Fragment>
      {ticketNumbers.map((ticketNumber, i) => {
        if (!ticketNumber) return <EmptyCell key={i} index={i} />

        return (
          <button
            type="button"
            key={i}
            className={classnames([
              'cb-ticket-cell',
              'bg-white border-b-2 border-r-2 border-gray-900 cursor-poroto flex h-8 sm:h-20 items-center justify-center p-1 relative w-1/10',
              selectedNumbers.includes(ticketNumber) && [
                'cb-ticket-cell--selected',
                'bg-orange-400',
              ],
            ])}
            onClick={() => handleClick(ticketNumber)}
            onKeyDown={ignoreHeldEnter}
            aria-pressed={selectedNumbers.includes(ticketNumber)}
          >
            <span
              className={classnames(
                ['absolute bottom-0 left-0 m-1 sm:m-2 right-0 top-0 z-0'],
                selectedNumbers.includes(ticketNumber) && 'poroto',
              )}
              style={{
                transform: `rotate(${ticketNumber + i}deg)`,
              }}
            ></span>
            <span className="font-medium relative text-lg sm:text-5xl text-shadow-white z-10">
              {ticketNumber}
            </span>
          </button>
        )
      })}
    </Fragment>
  )
}
