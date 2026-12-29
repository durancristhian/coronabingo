import { Ticket, TicketNumbers } from '~/interfaces/custom/Ticket'
import earlierTickets from '~/public/tickets.json'
import ownTickets from '~/public/tickets-v2.json'

const getCatalog = (version?: number): TicketNumbers[] | undefined => {
  // Games started before the field existed keep the cards they were dealt.
  if (version === undefined) return earlierTickets
  if (version === 2) return ownTickets
}

/** Undefined for a version this release does not know: never guess cards. */
export default function useTickets(
  ticketNumbers: string,
  version?: number,
): Ticket[] | undefined {
  const catalog = getCatalog(version)
  if (!catalog) return undefined

  return ticketNumbers
    ? ticketNumbers
        .split(',')
        .map(Number)
        .map(id => ({
          id,
          numbers: catalog[id - 1],
        }))
    : []
}
