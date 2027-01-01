import { Ticket } from '~/interfaces/custom/Ticket'
import { Prize, PrizeType, RoomBase } from '~/interfaces/models/Room'

const ROWS = [0, 1, 2]
const ROW_LENGTH = 9

/**
 * The prizes that still hold with these called numbers, newest number first.
 * Correcting a number hides its prize, and calling it again brings it back.
 */
export const getPrizes = (
  room: Pick<RoomBase, 'prizes' | 'timesPlayed'>,
  called: number[],
): Prize[] =>
  (room.prizes || []).filter(
    ({ game, numbers }) =>
      game === room.timesPlayed &&
      numbers.every(number => called.includes(number)),
  )

/**
 * A prize can be shared only until another number is called, and bingo ends the
 * line. `latest` holds every number that counts as the current one: a drawn
 * ball is in the room before screens show it.
 */
export const isPrizeOpen = (
  prizes: Prize[],
  type: PrizeType,
  latest: (number | undefined)[],
) => {
  if (type === 'line' && prizes.some(prize => prize.type === 'bingo')) {
    return false
  }
  const first = prizes.find(prize => prize.type === type)
  return !first || latest.includes(first.turn)
}

interface Chance {
  /** The number that completed it. */
  completedWith?: number
  missing: number[]
  numbers: number[]
}

const isNumber = (value: number | null): value is number => value !== null

/** The row or card closest to winning. Among complete ones, the earliest. */
export const getBestChance = (
  type: PrizeType,
  tickets: Ticket[],
  called: number[],
): Chance => {
  const chances = tickets
    .flatMap(({ numbers }) =>
      type === 'bingo'
        ? [numbers]
        : ROWS.map(row =>
            numbers.slice(row * ROW_LENGTH, (row + 1) * ROW_LENGTH),
          ),
    )
    .map(cells => {
      const numbers = cells.filter(isNumber)
      const missing = numbers.filter(number => !called.includes(number))
      return {
        completedWith: missing.length
          ? undefined
          : called.find(number => numbers.includes(number)),
        missing,
        numbers,
      }
    })
  const age = ({ completedWith }: Chance) =>
    completedWith === undefined ? 0 : called.indexOf(completedWith)

  return chances.sort(
    (a, b) => a.missing.length - b.missing.length || age(b) - age(a),
  )[0]
}

export interface Candidate {
  completedWith: number
  id: string
  name: string
  numbers: number[]
}

interface Person {
  id: string
  name: string
  tickets: Ticket[]
}

/** Who can already claim, in the order they completed it, and who is next. */
export const getCandidates = (
  type: PrizeType,
  people: Person[],
  called: number[],
) => {
  const ready: Candidate[] = []
  let oneAway = 0
  people.forEach(({ id, name, tickets }) => {
    const { completedWith, missing, numbers } = getBestChance(
      type,
      tickets,
      called,
    )
    if (missing.length === 1) oneAway++
    if (completedWith) ready.push({ completedWith, id, name, numbers })
  })
  ready.sort(
    (a, b) =>
      called.indexOf(b.completedWith) - called.indexOf(a.completedWith) ||
      a.name.localeCompare(b.name),
  )
  return { oneAway, ready }
}
