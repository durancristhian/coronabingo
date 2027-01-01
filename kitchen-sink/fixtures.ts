import { PlayerBase } from '~/interfaces/models/Player'
import { RoomBase } from '~/interfaces/models/Room'

/** Invented people, with the lengths that real lists have. */
const names = [
  'Abuela Nélida',
  'Beto',
  'Familia Gutiérrez Paz',
  'Juana y Simón',
  'Lucía',
  'María de los Ángeles Fernández Etcheverry',
  'Nico',
  'Tía Porota',
]

export const LONG_NAME = names[5]
export const HOST_ID = 'persona-5'
export const PLAYER_ID = 'persona-1'

/** Newest first, as the room keeps them. */
export const CALLED = [25, 71, 3, 90, 12, 60, 36, 83, 19, 8, 66, 47]

export type PlayerData = PlayerBase & { id: string }

/** Of the first person, by card. */
const marks: Record<number, number[]> = {
  1: [25, 71, 12, 36],
  2: [3, 60, 83, 19],
}

export const playersData: PlayerData[] = names.map((name, index) => ({
  date: {
    toDate: () => new Date('2027-01-01T20:00:00Z'),
  } as PlayerBase['date'],
  id: `persona-${index + 1}`,
  name,
  tickets: `${index * 2 + 1},${index * 2 + 2}`,
  ...(index ? {} : marks),
}))

export const roomData: RoomBase = {
  activateAdminCode: false,
  adminId: HOST_ID,
  bingoSpinner: true,
  code: 'snail,rainbow,banana',
  confettiType: '',
  date: playersData[0].date,
  hideNumbersMeaning: false,
  locked: false,
  name: 'Bingo de fin de año',
  readyToPlay: true,
  selectedNumbers: CALLED,
  soundToPlay: '',
  ticketsVersion: 2,
  timesPlayed: 1,
}
