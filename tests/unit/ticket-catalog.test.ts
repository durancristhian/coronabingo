import { expect, test } from 'vitest'
import ownTickets from '../../public/tickets-v2.json'
import {
  validateOwnTicketCatalog,
  validateTicketCatalog,
} from '../../scripts/ticket-catalog'
import { generateTickets } from '../../scripts/ticket-generator'
import { createTicketAssignments } from '../../utils/cardAllocation'

test('every catalog card is assigned once in consecutive player pairs', () => {
  expect(createTicketAssignments(6)).toEqual(['1,2', '3,4', '5,6'])
  expect(() => createTicketAssignments(3)).toThrow(/tickets per player/)
})

test('catalog validation accepts ten shared numbers and rejects eleven', () => {
  const common = Array.from({ length: 10 }, (_, index) => index + 1)
  const metadata = { ticketCount: 2, maxPlayers: 1 }
  expect(() =>
    validateTicketCatalog(
      [
        [...common, null],
        [...common, 20],
      ],
      metadata,
    ),
  ).not.toThrow()
  expect(() =>
    validateTicketCatalog(
      [
        [...common, 20],
        [...common, 20],
      ],
      metadata,
    ),
  ).toThrow(/1 and 2: 11/)
})

test('catalog validation rejects inconsistent count and player capacity', () => {
  expect(() =>
    validateTicketCatalog([[1], [2]], { ticketCount: 4, maxPlayers: 1 }),
  ).toThrow(/count must match/)
  expect(() =>
    validateTicketCatalog([[1], [2]], { ticketCount: 2, maxPlayers: 2 }),
  ).toThrow(/capacity must match/)
  expect(() =>
    validateTicketCatalog([[1]], { ticketCount: 1, maxPlayers: 1 }),
  ).toThrow(/tickets per player/)
})

test('the generator recreates our own cards', () => {
  expect(generateTickets(60)).toEqual(ownTickets.slice(0, 60))
})

test('our own cards keep every rule of a strip of six', () => {
  const strip = ownTickets.slice(0, 6)
  const metadata = { ticketCount: 6, maxPlayers: 3 }
  const changed = (card: number, change: (cells: (number | null)[]) => void) =>
    strip.map((cells, index) => {
      if (index !== card) return cells
      const copy = cells.slice()
      change(copy)
      return copy
    })
  expect(() => validateOwnTicketCatalog(strip, metadata)).not.toThrow()
  expect(() =>
    validateOwnTicketCatalog(
      changed(2, cells => cells.pop()),
      metadata,
    ),
  ).toThrow(/Card 3 must have 27 cells/)
  expect(() =>
    validateOwnTicketCatalog(
      changed(1, cells => {
        cells[cells.findIndex(Boolean)] = null
      }),
      metadata,
    ),
  ).toThrow(/Card 2 must have five numbers per row/)
  expect(() =>
    validateOwnTicketCatalog(
      changed(0, cells => {
        const first = cells.findIndex(Boolean)
        const second = cells.findIndex((n, index) => n && index > first)
        ;[cells[first], cells[second]] = [cells[second], cells[first]]
      }),
      metadata,
    ),
  ).toThrow(/Card 1 has a number outside its column/)
  expect(() =>
    validateOwnTicketCatalog(
      changed(0, cells => {
        const column = Array.from({ length: 9 }, (_, i) => i).find(
          i =>
            [cells[i], cells[i + 9], cells[i + 18]].filter(Boolean).length > 1,
        )!
        const [first, second] = [column, column + 9, column + 18].filter(
          cell => cells[cell],
        )
        ;[cells[first], cells[second]] = [cells[second], cells[first]]
      }),
      metadata,
    ),
  ).toThrow(/Card 1 must have ascending numbers/)
  // Another valid number of the same column breaks only the strip.
  expect(() =>
    validateOwnTicketCatalog([...strip.slice(1), strip[1]], metadata),
  ).toThrow(/Cards 1 to 6 must hold every number once/)
  expect(() =>
    validateOwnTicketCatalog([...strip, ...strip], {
      ticketCount: 12,
      maxPlayers: 6,
    }),
  ).toThrow(/No row may appear in two cards/)
})
