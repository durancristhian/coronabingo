import { RemoteData } from '~/interfaces/custom/RemoteData'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'

/** Supplied by the caller: every page loads this context, few use Firestore. */
export type SavePlayer = (room: Room, player: Player) => Promise<void>

export interface PlayersContextData {
  /** Being saved right now, so `state` does not have them yet. */
  adding: Player[]
  addPlayer: (room: Room, player: Player, save: SavePlayer) => Promise<void>
  /** Names that could not be saved, kept until they are added again. */
  notAdded: string[]
  removePlayer: (room: Room, player: Player, save: SavePlayer) => Promise<void>
  state: RemoteData<Error, Player[]>
}
