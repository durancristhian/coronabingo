import { Player } from '~/interfaces/models/Player'
import { Room, RoomBase, SetupChoices } from '~/interfaces/models/Room'
import { runTransaction } from '~/utils/firebase'

export type Transaction = Parameters<Parameters<typeof runTransaction>[0]>[0]

export class GameInProgressError extends Error {}

/**
 * A room only changes between games. The server repeats this check when another
 * device starts at the same time, and it fails offline instead of waiting to
 * change a later game.
 */
export const changeSetup = (
  room: Room,
  change: (transaction: Transaction, current: RoomBase) => void,
) =>
  runTransaction(async transaction => {
    const snapshot = await transaction.get(room.ref)
    const current = snapshot.data() as RoomBase | undefined
    if (!current) throw new Error('The room does not exist')
    if (current.readyToPlay) throw new GameInProgressError()
    change(transaction, current)
  })

const addPlayer = (room: Room, player: Player) =>
  changeSetup(room, transaction => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, ref, ...playerValues } = player
    transaction.set(player.ref, playerValues)
  })

const removePlayer = (room: Room, player: Player) =>
  changeSetup(room, (transaction, current) => {
    transaction.delete(player.ref)
    if (current.adminId === player.id) {
      transaction.update(room.ref, { adminId: '' })
    }
  })

const saveChoices = (room: Room, choices: SetupChoices) =>
  changeSetup(room, transaction => {
    transaction.update(room.ref, choices)
  })

const setupApi = { addPlayer, removePlayer, saveChoices }

export default setupApi
