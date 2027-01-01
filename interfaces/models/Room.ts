import firebase from 'firebase/compat/app'
import { ConfettiType } from '~/interfaces/custom/ConfettiType'

export type PrizeType = 'bingo' | 'line'

/** Someone who won, by their own claim or announced by the host. */
export interface Prize {
  /** An older tab can restart without clearing them: each one says its game. */
  game: number
  name: string
  /** The row or the card. It wins only while all of them are called. */
  numbers: number[]
  playerId: string
  /** How many numbers had been called when it was saved. One more ends it. */
  turn: number
  type: PrizeType
}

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
  /** Lets everyone claim line and bingo. Earlier rooms do not have it. */
  prizeClaims?: boolean
  prizes?: Prize[]
  readyToPlay: boolean
  selectedNumbers: number[]
  soundCommandId?: string
  soundToPlay: string
  /** Which cards the current game uses. Without it, the earlier ones. */
  ticketsVersion?: number
  timesPlayed: number
}

/** What room setup lets the host choose, besides who plays. */
export type SetupChoices = Partial<
  Pick<
    RoomBase,
    | 'activateAdminCode'
    | 'adminId'
    | 'bingoSpinner'
    | 'hideNumbersMeaning'
    | 'prizeClaims'
  >
>

export interface Room extends RoomBase {
  id: string
  ref: firebase.firestore.DocumentReference
}
