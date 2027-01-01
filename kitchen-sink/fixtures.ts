import { PlayerBase } from '~/interfaces/models/Player'
import { Prize, PrizeType, RoomBase } from '~/interfaces/models/Room'
import { getTickets } from '~/utils/getTickets'
import { getBestChance } from '~/utils/prizes'
import ticketsMetadata from '~/public/tickets-metadata.json'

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
  // One mark is enough for the app to count someone as playing.
  ...(index ? { [index * 2 + 1]: [0] } : marks),
}))

/** As many people as a room takes. */
export const fullRoom: PlayerData[] = Array.from(
  { length: ticketsMetadata.maxPlayers },
  (_, index) => ({
    ...playersData[index % names.length],
    id: `persona-${index + 1}`,
    name: `${names[index % names.length]} ${index + 1}`,
  }),
)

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
  prizeClaims: true,
  prizes: [],
  readyToPlay: true,
  selectedNumbers: CALLED,
  soundToPlay: '',
  ticketsVersion: 2,
  timesPlayed: 1,
}

/** The first row, or the first card, of someone. */
const numbersFor = (type: PrizeType, person: number) =>
  getBestChance(
    type,
    getTickets(playersData[person - 1].tickets, roomData.ticketsVersion) || [],
    [],
  ).numbers

const call = (...numbers: number[]) => [...new Set([...numbers, ...CALLED])]

/** Two people have a line, and another one is missing a number. */
export const CALLED_FOR_LINE = call(
  ...numbersFor('line', 1),
  ...numbersFor('line', 2),
  ...numbersFor('line', 7).slice(1),
)

/** Everybody has a line. */
export const CALLED_FOR_MANY = call(
  ...playersData.flatMap((_, index) => numbersFor('line', index + 1)),
)

/** The second person has a whole card. */
export const CALLED_FOR_BINGO = call(
  ...numbersFor('bingo', 2),
  ...CALLED_FOR_LINE,
)

export const won = (
  type: PrizeType,
  person: number,
  called: number[],
): Prize => ({
  game: roomData.timesPlayed,
  name: names[person - 1],
  newest: called[0],
  numbers: numbersFor(type, person),
  playerId: `persona-${person}`,
  turn: called.length,
  type,
})
