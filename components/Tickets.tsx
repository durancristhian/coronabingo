import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment } from 'react'
import Box from '~/components/Box'
import Cells from '~/components/Cells'
import LoadError from '~/components/Error'
import Message from '~/components/Message'
import useCardMarks from '~/hooks/useCardMarks'
import useTickets from '~/hooks/useTickets'
import { Player } from '~/interfaces/models/Player'

interface Props {
  player: Player
  version?: number
}

export default function Tickets({ player, version }: Props) {
  const tickets = useTickets(player.tickets, version)
  const { error, getMarked, changeMarked } = useCardMarks(player)
  const { t } = useTranslation()

  if (!tickets) {
    return (
      <Box>
        <LoadError />
      </Box>
    )
  }

  return (
    <Fragment>
      {error && (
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
            <div className="cb-ticket-grid border-l-2 border-gray-900 flex flex-wrap mt-2">
              <Cells
                ticketNumbers={ticket.numbers}
                selectedNumbers={getMarked(ticket)}
                onSelectNumber={newSelectedNumbers => {
                  changeMarked(ticket, newSelectedNumbers)
                }}
              />
            </div>
          </Box>
        </div>
      ))}
    </Fragment>
  )
}
