import { RemoteData } from '~/interfaces/custom/RemoteData'
import { Room, SetupChoices } from '~/interfaces/models/Room'

export interface RoomContextData {
  /** Whether some choice has not been saved yet. */
  saving: boolean
  state: RemoteData<Error, Room | null>
  /** Rejects when the choices could not be saved and were undone. */
  updateRoom: (
    choices: SetupChoices,
    save: (room: Room, choices: SetupChoices) => Promise<void>,
  ) => Promise<void>
}
