import { RemoteData } from '~/interfaces/custom/RemoteData'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'

export interface PlayersContextData {
  /** Being saved right now, so `state` does not have them yet. */
  adding: Player[]
  addPlayer: (room: Room, name: string) => Promise<void>
  removePlayer: (room: Room, player: Player) => Promise<void>
  state: RemoteData<Error, Player[]>
}
