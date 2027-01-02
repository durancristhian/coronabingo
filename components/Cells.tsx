import classnames from 'classnames'
import { Fragment } from 'react'
import EmptyCell from '~/components/EmptyCell'
import { TicketNumbers } from '~/interfaces/custom/Ticket'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

interface Props {
  ticketNumbers: TicketNumbers
  selectedNumbers: number[]
  onSelectNumber: (n: number) => void
}

export default function Cells({
  ticketNumbers,
  selectedNumbers,
  onSelectNumber,
}: Props) {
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
              'border-b-2 border-r-2 cursor-poroto flex items-center justify-center p-1 relative w-1/10',
              selectedNumbers.includes(ticketNumber) &&
                'cb-ticket-cell--selected',
            ])}
            onClick={() => onSelectNumber(ticketNumber)}
            onKeyDown={ignoreHeldEnter}
            aria-pressed={selectedNumbers.includes(ticketNumber)}
          >
            <span
              className={classnames(
                ['absolute inset-0 m-px sm:m-1 z-0'],
                selectedNumbers.includes(ticketNumber) && 'poroto',
              )}
              style={{
                transform: `rotate(${ticketNumber + i}deg)`,
              }}
            ></span>
            <span className="cb-ticket-number font-medium relative text-shadow-white z-10">
              {ticketNumber}
            </span>
          </button>
        )
      })}
    </Fragment>
  )
}
