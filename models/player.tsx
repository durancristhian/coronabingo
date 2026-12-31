import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { FieldValue, Timestamp } from '~/utils/firebase'

const createPlayer = (room: Room, name: string): Player => {
  const ref = room.ref.collection('players').doc()

  return {
    id: ref.id,
    ref,
    // Without cards, someone is not in a game yet. Starting one deals them.
    tickets: '',
    date: Timestamp.fromDate(new Date()),
    name,
  }
}

/** Marks live in one field per card, so a card dealt again must lose them. */
const prepareForGame = (tickets: string) => ({
  ...Object.fromEntries(
    tickets.split(',').map(ticketId => [ticketId, FieldValue.delete()]),
  ),
  tickets,
})

const playerApi = {
  createPlayer,
  prepareForGame,
}

export default playerApi
