import { hash } from 'crypto'
import { TicketNumbers } from '../interfaces/custom/Ticket'

// Our own cards, made from scratch. Printed kits and games in progress depend
// on them, so nothing here may change the result: see validate-tickets.
const SEED = 20261229
const CARDS = 1440
export const CARDS_PER_STRIP = 6
const NUMBERS_PER_CARD = 15
const NUMBERS_PER_ROW = 5
export const MAX_SHARED_NUMBERS = 7

const COLUMNS = Array.from({ length: 9 }, (_, column) => column)
const ROW_CHOICES: Record<number, number[][]> = {
  1: [[0], [1], [2]],
  2: [
    [0, 1],
    [0, 2],
    [1, 2],
  ],
  3: [[0, 1, 2]],
}

/** 1-9, 10-19, ..., 80-90 */
export const columnOf = (number: number) => Math.min(Math.floor(number / 10), 8)

const numbersByColumn = COLUMNS.map(column =>
  Array.from({ length: 90 }, (_, index) => index + 1).filter(
    number => columnOf(number) === column,
  ),
)

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

/** Repeatable randomness: SHA-256 in counter mode. */
function createRandom(seed: number) {
  let counter = 0
  const pool: number[] = []
  const next = () => {
    if (!pool.length) {
      const bytes = hash('sha256', `coronabingo:${seed}:${counter++}`, 'buffer')
      for (let i = 0; i < 32; i += 4) pool.push(bytes.readUInt32BE(i))
    }
    return pool.pop() as number
  }
  const below = (limit: number) => {
    const fair = 2 ** 32 - (2 ** 32 % limit)
    let value = next()
    while (value >= fair) value = next()
    return value % limit
  }
  const shuffle = (values: number[]) => {
    const result = values.slice()
    for (let i = result.length - 1; i > 0; i--) {
      const j = below(i + 1)
      const swapped = result[i]
      result[i] = result[j]
      result[j] = swapped
    }
    return result
  }
  return { below, shuffle }
}

type Random = ReturnType<typeof createRandom>

/** How many numbers each card of a strip has per column: 1 to 3. */
function chooseColumnCounts({ below }: Random) {
  for (;;) {
    const cards = Array.from({ length: CARDS_PER_STRIP }, () =>
      COLUMNS.map(() => 1),
    )
    COLUMNS.forEach(column => {
      let extra = numbersByColumn[column].length - CARDS_PER_STRIP
      while (extra) {
        const card = cards[below(CARDS_PER_STRIP)]
        if (card[column] < 3) {
          card[column]++
          extra--
        }
      }
    })
    if (cards.every(counts => sum(counts) === NUMBERS_PER_CARD)) return cards
  }
}

/** Which rows hold the numbers of each column: 5 numbers per row. */
function chooseRows(counts: number[], { below }: Random) {
  for (;;) {
    const rows = counts.map(count => {
      const choices = ROW_CHOICES[count]
      return choices[below(choices.length)]
    })
    const isFull = (row: number) =>
      rows.filter(chosen => chosen.includes(row)).length === NUMBERS_PER_ROW
    if ([0, 1, 2].every(isFull)) return rows
  }
}

/** Six cards that hold every number from 1 to 90 once. */
function createStrip(random: Random): TicketNumbers[] {
  const decks = numbersByColumn.map(numbers => random.shuffle(numbers))
  return chooseColumnCounts(random).map(counts => {
    const card: TicketNumbers = Array.from({ length: 27 }, () => null)
    chooseRows(counts, random).forEach((rows, column) => {
      const numbers = decks[column].splice(0, rows.length).sort((a, b) => a - b)
      rows.forEach((row, index) => {
        card[row * 9 + column] = numbers[index]
      })
    })
    return card
  })
}

export const numbersOf = (card: TicketNumbers) =>
  card.filter((number): number is number => number !== null)

export const rowsOf = (card: TicketNumbers) =>
  [0, 9, 18].map(start => numbersOf(card.slice(start, start + 9)))

/** The numbers of a card as bits, to compare a million pairs quickly. */
export const toBits = (card: TicketNumbers) => {
  const bits = [0, 0, 0]
  numbersOf(card).forEach(number => {
    bits[Math.floor((number - 1) / 30)] |= 1 << (number - 1) % 30
  })
  return bits
}

const countBits = (value: number) => {
  let count = 0
  for (let rest = value; rest; rest &= rest - 1) count++
  return count
}

export const countShared = (first: number[], second: number[]) =>
  countBits(first[0] & second[0]) +
  countBits(first[1] & second[1]) +
  countBits(first[2] & second[2])

export function generateTickets(count = CARDS): TicketNumbers[] {
  const random = createRandom(SEED)
  const cards: TicketNumbers[] = []
  const accepted: number[][] = []
  const usedRows = new Set<string>()

  while (cards.length < count) {
    const strip = createStrip(random)
    const rows = strip.flatMap(rowsOf).map(row => row.join())
    const isNew =
      rows.every(row => !usedRows.has(row)) &&
      strip.every(card => {
        const bits = toBits(card)
        return accepted.every(
          other => countShared(bits, other) <= MAX_SHARED_NUMBERS,
        )
      })
    if (!isNew) continue
    cards.push(...strip)
    strip.forEach(card => accepted.push(toBits(card)))
    rows.forEach(row => usedRows.add(row))
  }

  return cards
}
