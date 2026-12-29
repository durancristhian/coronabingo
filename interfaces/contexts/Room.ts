import { RemoteData } from '~/interfaces/custom/RemoteData'
import { Room, SetupChoices } from '~/interfaces/models/Room'

export interface RoomContextData {
  state: RemoteData<Error, Room | null>
  /** Rejects when the choices could not be saved and were undone. */
  updateRoom: (choices: SetupChoices) => Promise<void>
}
