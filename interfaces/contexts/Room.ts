import { RemoteData } from '~/interfaces/custom/RemoteData'
import { Room, SetupChoices } from '~/interfaces/models/Room'

export interface RoomContextData {
  /** Whether the server has stopped confirming that the room is up to date. */
  outdated: boolean
  /** Whether some choice has not been saved yet. */
  saving: boolean
  state: RemoteData<Room | null>
  /** Rejects when the choices could not be saved and were undone. */
  updateRoom: (
    choices: SetupChoices,
    save: (room: Room, choices: SetupChoices) => Promise<void>,
  ) => Promise<void>
}
