import firebase from 'firebase/compat/app'
import { ConfettiType } from '~/interfaces/custom/ConfettiType'

export interface RoomBase {
  activateAdminCode: boolean
  adminId: string
  bingoSpinner: boolean
  code: string
  confettiType: ConfettiType
  date: firebase.firestore.Timestamp
  hideNumbersMeaning: boolean
  locked: boolean
  name: string
  readyToPlay: boolean
  selectedNumbers: number[]
  soundCommandId?: string
  soundToPlay: string
  timesPlayed: number
  streamerView: boolean
}

/** What room setup lets the host choose, besides who plays. */
export type SetupChoices = Partial<
  Pick<
    RoomBase,
    'activateAdminCode' | 'adminId' | 'bingoSpinner' | 'hideNumbersMeaning'
  >
>

export interface Room extends RoomBase {
  id: string
  ref: firebase.firestore.DocumentReference
}
