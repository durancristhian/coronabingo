import { knuthShuffle } from 'knuth-shuffle'
import ticketsMetadata from '~/public/tickets-metadata.json'
import { createTicketAssignments } from '~/utils/cardAllocation'

const tickets = createTicketAssignments(ticketsMetadata.ticketCount)

/** A pair of cards for each player, in a new random order every time. */
export const shuffleTickets = (): string[] => knuthShuffle(tickets.slice(0))
