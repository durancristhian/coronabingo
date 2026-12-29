import { Player, PlayerBase } from '~/interfaces/models/Player'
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
    selectedNumbers: [],
  }
}

const excludeExtraFields = (player: Player): PlayerBase => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, ref, ...playerValues } = player

  return playerValues
}

/** New cards, and no marks: those live in one field for each previous card. */
const prepareForGame = (player: Player, tickets: string) => ({
  ...Object.fromEntries(
    Object.keys(player)
      .filter(key => !Number.isNaN(Number(key)))
      .map(ticketId => [ticketId, FieldValue.delete()]),
  ),
  selectedNumbers: [],
  tickets,
})

const playerApi = {
  createPlayer,
  excludeExtraFields,
  prepareForGame,
}

export default playerApi
