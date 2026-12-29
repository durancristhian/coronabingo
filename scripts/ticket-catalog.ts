import assert from 'assert'
import { TicketNumbers } from '../interfaces/custom/Ticket'
import { TICKETS_PER_PLAYER } from '../utils/cardAllocation'
import {
  CARDS_PER_STRIP,
  columnOf,
  countShared,
  MAX_SHARED_NUMBERS,
  numbersOf,
  rowsOf,
  toBits,
} from './ticket-generator'

const MAX_SHARED_NUMBERS_EARLIER = 10

export function validateTicketCatalog(
  tickets: TicketNumbers[],
  metadata: { ticketCount: number; maxPlayers: number },
  maxShared = MAX_SHARED_NUMBERS_EARLIER,
) {
  assert.strictEqual(
    metadata.ticketCount,
    tickets.length,
    'Ticket metadata count must match the catalog',
  )
  assert.strictEqual(
    tickets.length % TICKETS_PER_PLAYER,
    0,
    `Ticket catalog must contain ${TICKETS_PER_PLAYER} tickets per player`,
  )
  assert.strictEqual(
    metadata.maxPlayers,
    tickets.length / TICKETS_PER_PLAYER,
    'Ticket metadata capacity must match the catalog',
  )

  const cards = tickets.map(toBits)
  const violations: string[] = []
  for (let first = 0; first < cards.length; first++) {
    for (let second = first + 1; second < cards.length; second++) {
      const shared = countShared(cards[first], cards[second])
      if (shared > maxShared) {
        violations.push(`${first + 1} and ${second + 1}: ${shared}`)
      }
    }
  }
  assert.strictEqual(
    violations.length,
    0,
    `Cards sharing more than ${maxShared} numbers:\n${violations.join('\n')}`,
  )
}

/** The rules of our own cards, on top of those of any catalog. */
export function validateOwnTicketCatalog(
  tickets: TicketNumbers[],
  metadata: { ticketCount: number; maxPlayers: number },
) {
  tickets.forEach((ticket, index) => {
    const name = `Card ${index + 1}`
    assert.strictEqual(ticket.length, 27, `${name} must have 27 cells`)
    assert.ok(
      rowsOf(ticket).every(row => row.length === 5),
      `${name} must have five numbers per row`,
    )
    assert.ok(
      ticket.every(
        (number, cell) => number === null || columnOf(number) === cell % 9,
      ),
      `${name} has a number outside its column`,
    )
    for (let column = 0; column < 9; column++) {
      const numbers = numbersOf([0, 9, 18].map(row => ticket[row + column]))
      assert.ok(
        numbers.length > 0 &&
          numbers.every((number, i) => i === 0 || number > numbers[i - 1]),
        `${name} must have ascending numbers in every column`,
      )
    }
  })
  for (let first = 0; first < tickets.length; first += CARDS_PER_STRIP) {
    const numbers = tickets
      .slice(first, first + CARDS_PER_STRIP)
      .flatMap(numbersOf)
      .sort((a, b) => a - b)
    assert.ok(
      numbers.length === 90 && numbers.every((n, index) => n === index + 1),
      `Cards ${first + 1} to ${first +
        CARDS_PER_STRIP} must hold every number once`,
    )
  }
  const rows = tickets.flatMap(rowsOf).map(row => row.join())
  assert.strictEqual(
    new Set(rows).size,
    rows.length,
    'No row may appear in two cards',
  )
  validateTicketCatalog(tickets, metadata, MAX_SHARED_NUMBERS)
}
