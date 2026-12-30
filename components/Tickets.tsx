import { captureException } from '@sentry/browser'
import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, useState } from 'react'
import Box from '~/components/Box'
import Cells from '~/components/Cells'
import LoadError from '~/components/Error'
import Message from '~/components/Message'
import useTickets from '~/hooks/useTickets'
import { Player } from '~/interfaces/models/Player'
import { FieldValue } from '~/utils/firebase'

interface Props {
  player: Player
  version?: number
}

export default function Tickets({ player, version }: Props) {
  const tickets = useTickets(player.tickets, version)
  const [writeError, setWriteError] = useState(false)
  const { t } = useTranslation()

  const setSelectedNumbers = async (
    ticketId: number,
    newSelectedNumbers: number[],
  ) => {
    const selectedNumbers = player[ticketId] || []
    const addedNumber = newSelectedNumbers.find(
      number => !selectedNumbers.includes(number),
    )
    const removedNumber = selectedNumbers.find(
      number => !newSelectedNumbers.includes(number),
    )

    try {
      setWriteError(false)
      if (addedNumber !== undefined) {
        await player.ref.update({
          [ticketId]: FieldValue.arrayUnion(addedNumber),
        })
      } else if (removedNumber !== undefined) {
        await player.ref.update({
          [ticketId]: FieldValue.arrayRemove(removedNumber),
        })
      }
    } catch (error) {
      // The player subscription handles removal and replaces the cards.
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'not-found'
      )
        return
      setWriteError(true)
      captureException(error)
    }
  }

  if (!tickets) {
    return (
      <Box>
        <LoadError />
      </Box>
    )
  }

  return (
    <Fragment>
      {writeError && (
        <div role="alert" className="mb-4">
          <Message type="error">{t('playerId:mark-error')}</Message>
        </div>
      )}
      {tickets.map((ticket, i) => (
        <div
          key={i}
          aria-labelledby={`ticket-${ticket.id}`}
          data-testid="bingo-card"
          className={classnames(['cb-ticket', i !== 0 && 'mt-4'])}
          role="group"
        >
          <Box>
            <p className="font-semibold uppercase" id={`ticket-${ticket.id}`}>
              {t('common:ticket', { count: 1, ticketId: ticket.id })}
            </p>
            <div className="cb-ticket-grid border-l-2 border-t-2 border-gray-900 flex flex-wrap mt-2">
              <Cells
                ticketNumbers={ticket.numbers}
                selectedNumbers={player[ticket.id]}
                onSelectNumber={newSelectedNumbers => {
                  setSelectedNumbers(ticket.id, newSelectedNumbers)
                }}
              />
            </div>
          </Box>
        </div>
      ))}
    </Fragment>
  )
}
