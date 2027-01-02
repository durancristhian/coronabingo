import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import PrizeClaims from '~/components/PrizeClaims'
import PrizeNotices from '~/components/PrizeNotices'
import Toasts from '~/components/Toasts'
import { Player } from '~/interfaces/models/Player'
import { Prize, Room } from '~/interfaces/models/Room'
import { getTickets } from '~/utils/getTickets'
import { getPrizes } from '~/utils/prizes'
import { database } from './database'
import { roomFixture, Translation } from './fixtures'

const card = getTickets('1', 2)![0].numbers.filter(
  (number): number is number => number !== null,
)
const row = card.slice(0, 5)
const next = Array.from({ length: 90 }, (_, index) => index + 1).find(
  number => !card.includes(number),
)!

function openGame(called: number[], language: 'en' | 'es' = 'es') {
  let room = roomFixture({
    prizeClaims: true,
    readyToPlay: true,
    selectedNumbers: [...called].reverse(),
    ticketsVersion: 2,
    timesPlayed: 1,
  })
  const page = () => {
    const shared = {
      prizes: getPrizes(room, room.selectedNumbers),
      revealed: room.selectedNumbers,
      room,
    }
    return (
      <Translation language={language}>
        <PrizeClaims
          {...shared}
          player={{ id: 'bruno', name: 'Bruno', tickets: '1' } as Player}
        />
        <PrizeNotices {...shared} isAdmin={false} />
        <Toasts />
      </Translation>
    )
  }
  const view = render(page())
  return {
    change: (changes: Partial<Room>) => {
      room = { ...room, ...changes }
      view.rerender(page())
    },
    speak: (changed: 'en' | 'es') => {
      language = changed
      view.rerender(page())
    },
  }
}

const button = (name: string) => screen.getByRole('button', { name })
const tap = (name: string) => act(async () => button(name).click())
const isOff = (name: string) =>
  button(name).getAttribute('aria-disabled') === 'true'
const pass = (milliseconds: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(milliseconds)))
/** One that is leaving stays in the page: nothing ends its animation here. */
const shownToast = () =>
  document.querySelector('.Toastify__toast:not([class*=bounce-exit])')
    ?.textContent || ''
const confetti = () => document.querySelectorAll('.confetti-base').length

const line = (changes: Partial<Prize> = {}): Prize => ({
  game: 1,
  name: 'Ana',
  newest: row[4],
  numbers: row,
  playerId: 'ana',
  turn: 5,
  type: 'line',
  ...changes,
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a claim that fails after the next ball still says so', async () => {
  database.runTransaction.mockReturnValue(new Promise(() => undefined))
  const game = openGame(row)
  await tap('¡Línea!')
  expect(isOff('Revisando…')).toBe(true)
  // Claiming both at once could close the line with the bingo.
  expect(isOff('¡Bingo!')).toBe(true)
  game.change({ selectedNumbers: [next, ...[...row].reverse()] })
  await pass(10000)
  expect(screen.getByText(/^No pudimos comprobar tu cartón/)).toBeTruthy()
  expect(isOff('¡Línea!')).toBe(false)
  expect(isOff('¡Bingo!')).toBe(false)
})

test('an error leaves when the room brings the prize anyway', async () => {
  database.runTransaction.mockReturnValue(new Promise(() => undefined))
  const game = openGame(row)
  await tap('¡Línea!')
  await pass(10000)
  expect(screen.getByText(/^No pudimos comprobar tu cartón/)).toBeTruthy()
  game.change({ prizes: [line({ name: 'Bruno', playerId: 'bruno' })] })
  await pass(0)
  expect(screen.getByText('Ya la cantaste')).toBeTruthy()
  expect(screen.queryByText(/^No pudimos comprobar/)).toBeNull()
})

test('the answer follows the language and leaves with the next number', async () => {
  const game = openGame(row.slice(0, 4))
  await tap('¡Línea!')
  expect(screen.getByText(/le falta el/)).toBeTruthy()
  game.speak('en')
  expect(
    screen.getByText(`Not yet. Your closest row still needs ${row[4]}.`),
  ).toBeTruthy()
  game.change({ selectedNumbers: [next, ...row.slice(0, 4)] })
  expect(screen.queryByText(/^Not yet/)).toBeNull()
})

test('closing the notice does not leave the confetti falling', async () => {
  const game = openGame(row)
  game.change({ prizes: [line()] })
  await pass(0)
  expect(screen.getByText('¡Ana cantó línea!')).toBeTruthy()
  expect(confetti()).toBe(20)
  await tap('Cerrar')
  await pass(6000)
  expect(confetti()).toBe(0)
  expect(isOff('¡Yo también!')).toBe(false)
})

test('hiding the confetti of the host just after a prize leaves none falling', async () => {
  const game = openGame(row)
  game.change({ bingoSpinner: false, confettiType: 'confetti' })
  game.change({ prizes: [line()] })
  await pass(0)
  game.change({ confettiType: '' })
  await pass(0)
  expect(confetti()).toBe(0)
})

test('reduced motion has the notice without confetti', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const game = openGame(row)
  game.change({ prizes: [line()] })
  await pass(0)
  expect(screen.getByText('¡Ana cantó línea!')).toBeTruthy()
  expect(confetti()).toBe(0)
})

test('removing a number of the prize tells everyone, and so does its return', async () => {
  const game = openGame(row)
  game.change({ prizes: [line()] })
  await pass(0)
  expect(confetti()).toBe(20)
  const newestFirst = [next, ...[...row].reverse()]
  game.change({ selectedNumbers: newestFirst })
  game.change({ selectedNumbers: newestFirst.slice(1) })
  await pass(0)
  expect(shownToast()).toContain('¡Ana cantó línea!')

  game.change({ selectedNumbers: [next, ...row.slice(1)] })
  await pass(1000)
  expect(shownToast()).toBe(
    `La línea de Ana ya no valeSe quitó el ${row[0]}. Ya se puede volver a cantar.`,
  )
  expect(confetti()).toBe(0)
  expect(isOff('¡Línea!')).toBe(false)
  game.speak('en')
  await pass(0)
  expect(shownToast()).toContain("Ana's line no longer counts")
  game.speak('es')

  game.change({ selectedNumbers: [row[0], next, ...row.slice(1)] })
  await pass(1000)
  expect(shownToast()).toContain('¡Ana cantó línea!')
})

test('a shared prize that someone keeps does not open again', async () => {
  const game = openGame(card)
  const shared = [
    line(),
    line({ name: 'Eva', numbers: card.slice(5, 10), playerId: 'eva' }),
  ]
  game.change({ prizes: shared })
  await pass(0)
  game.change({ selectedNumbers: card.slice(1).reverse() })
  await pass(1000)
  expect(shownToast()).toBe(`La línea de Ana ya no valeSe quitó el ${row[0]}. `)
})

test('a number can take the line and the bingo away', async () => {
  const game = openGame(card)
  game.change({
    prizes: [
      line(),
      line({ newest: card[14], numbers: card, turn: 15, type: 'bingo' }),
      line({ name: 'Eva', numbers: card, playerId: 'eva', type: 'bingo' }),
    ],
  })
  await pass(12000)
  await pass(1000)
  expect(shownToast()).toContain('¿Otra partida?')
  game.change({ selectedNumbers: card.slice(1).reverse() })
  await pass(1000)
  expect(shownToast()).toBe(
    `La línea de Ana ya no valeEl bingo de Ana y Eva ya no valeSe quitó el ${row[0]}. Ya se pueden volver a cantar.`,
  )
  await pass(9000)
  await pass(1000)
  expect(shownToast()).toBe('')
})

test('two prizes that come back are announced together', async () => {
  const game = openGame(card)
  const numbers = [...card].reverse()
  game.change({
    prizes: [
      line(),
      line({ name: 'Eva', numbers: card, playerId: 'eva', type: 'bingo' }),
    ],
  })
  await pass(0)
  game.change({ selectedNumbers: numbers.slice(0, -1) })
  await pass(1000)
  game.change({ selectedNumbers: [row[0], ...numbers.slice(0, -1)] })
  await pass(1000)
  expect(shownToast()).toContain('¡Ana cantó línea!')
  expect(shownToast()).toContain('¡Eva cantó bingo!')
})

test('the bingo can open again while someone keeps the line', async () => {
  const game = openGame(card)
  game.change({
    prizes: [
      line(),
      line({ name: 'Eva', numbers: card.slice(5, 10), playerId: 'eva' }),
      line({ numbers: card, type: 'bingo' }),
    ],
  })
  await pass(0)
  game.change({ selectedNumbers: card.slice(1).reverse() })
  await pass(1000)
  expect(shownToast()).toContain(
    `Se quitó el ${row[0]}. Ya se puede volver a cantar bingo.`,
  )
})
