import { Ticket } from '~/interfaces/custom/Ticket'
import { Prize, PrizeType, RoomBase } from '~/interfaces/models/Room'

export const PRIZE_TYPES: PrizeType[] = ['line', 'bingo']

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
 * line. `seen` is what the screen shows, newest first. Without the prize's
 * newest number, corrected since, how many there are decides.
 */
export const isPrizeOpen = (
  prizes: Prize[],
  type: PrizeType,
  seen: number[],
) => {
  if (type === 'line' && prizes.some(prize => prize.type === 'bingo')) {
    return false
  }
  const first = prizes.find(prize => prize.type === type)
  if (!first) return true
  return seen.indexOf(first.newest) <= 0 && seen.length <= first.turn
}

export interface LostPrize {
  names: string[]
  /** Nobody holds it now, so it can be claimed again. */
  reopens: boolean
  type: PrizeType
}

/** What the room has to know when correcting a number takes prizes away. */
export const getLostPrizes = (before: Prize[], after: Prize[]): LostPrize[] =>
  PRIZE_TYPES.map(type => ({
    names: before
      .filter(
        prize =>
          prize.type === type &&
          !after.some(
            kept => kept.type === type && kept.playerId === prize.playerId,
          ),
      )
      .map(({ name }) => name),
    // A bingo also closes the line.
    reopens: !after.some(kept => kept.type === type || kept.type === 'bingo'),
    type,
  })).filter(({ names }) => names.length)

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
