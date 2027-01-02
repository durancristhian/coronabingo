import firebase from 'firebase/compat/app'

export type PrizeType = 'bingo' | 'line'

/** Someone who won, by their own claim or announced by the host. */
export interface Prize {
  /** An older tab can restart without clearing them: each one says its game. */
  game: number
  name: string
  /** The newest number on the screen that claimed. The next one ends it. */
  newest: number
  /** The row or the card. It wins only while all of them are called. */
  numbers: number[]
  playerId: string
  /** How many numbers that screen showed, in case the newest is corrected. */
  turn: number
  type: PrizeType
}

export interface RoomBase {
  activateAdminCode: boolean
  adminId: string
  bingoSpinner: boolean
  code: string
  /** Dropped by the host. Earlier releases also saved other celebrations. */
  confettiType: '' | 'confetti'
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
