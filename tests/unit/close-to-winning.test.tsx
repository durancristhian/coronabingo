import { act, fireEvent, render, screen } from '@testing-library/react'
import ReactModal from 'react-modal'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import CloseToWinning from '~/components/CloseToWinning'
import { Player } from '~/interfaces/models/Player'
import { Prize, Room } from '~/interfaces/models/Room'
import { getTickets } from '~/utils/getTickets'
import { getPrizes } from '~/utils/prizes'
import { database } from './database'
import { roomFixture, Translation } from './fixtures'

const rowOf = (id: number) =>
  getTickets(String(id), 2)![0]
    .numbers.slice(0, 9)
    .filter((number): number is number => number !== null)

// Two tickets whose first rows share no number.
const BRUNO = 1
const CARLA = Array.from({ length: 200 }, (_, index) => index + 2).find(
  id => !rowOf(id).some(number => rowOf(BRUNO).includes(number)),
)!
const both = [...rowOf(BRUNO), ...rowOf(CARLA)]

type Saved = { name: string; tickets: string; [ticket: number]: number[] }
const person = (name: string, ticket: number, marked = true): Saved => ({
  name,
  tickets: String(ticket),
  ...(marked && { [ticket]: [rowOf(ticket)[0]] }),
})

/** The list of people, and each one the card still listens to. */
function peopleOf(saved: Record<string, Saved>) {
  const listeners = new Map<string, (doc: object) => void>()
  const ref = (id: string) => ({
    onSnapshot: (next: (doc: object) => void) => {
      listeners.set(id, next)
      return () => listeners.delete(id)
    },
  })
  const collection = {
    onSnapshot: (_options: object, next: (list: object) => void) => {
      listeners.set('list', next)
      return () => listeners.delete('list')
    },
  }
  const send = (fromCache: boolean) =>
    act(() =>
      listeners.get('list')?.({
        docs: Object.entries(saved).map(([id, data]) => ({
          data: () => data,
          id,
          ref: ref(id),
        })),
        metadata: { fromCache },
      }),
    )
  return {
    listeners,
    mark: (id: string) =>
      act(() => {
        saved[id] = person(saved[id].name, Number(saved[id].tickets))
        listeners.get(id)?.({ data: () => saved[id], exists: true })
      }),
    roomRef: ({ collection: () => collection } as unknown) as Room['ref'],
    send,
  }
}

const prizeOf = (name: string, ticket: number, turn: number): Prize => ({
  game: 1,
  name,
  newest: both[both.length - 1],
  numbers: rowOf(ticket),
  playerId: name.toLowerCase(),
  turn,
  type: 'line',
})

function openCard(people: ReturnType<typeof peopleOf>, called: number[]) {
  let room = roomFixture({
    adminId: 'ana',
    prizeClaims: true,
    readyToPlay: true,
    ref: people.roomRef,
    selectedNumbers: [...called].reverse(),
    ticketsVersion: 2,
    timesPlayed: 1,
  })
  const page = () => (
    <Translation language="es">
      <CloseToWinning
        prizes={getPrizes(room, room.selectedNumbers)}
        revealed={room.selectedNumbers}
        room={room}
      />
    </Translation>
  )
  const view = render(page())
  people.send(false)
  return {
    change: (changes: Partial<Room>) => {
      room = { ...room, ...changes }
      view.rerender(page())
    },
    unmount: view.unmount,
  }
}

const announceLine = () =>
  act(() => {
    const button = screen.getByRole('button', { name: 'Anunciar línea' })
    button.focus()
    button.click()
  })
const confirm = () => screen.getByRole('button', { name: 'Anunciar a la sala' })
const isTicked = (name: string) =>
  (screen.getByRole('checkbox', { name }) as HTMLInputElement).checked

beforeEach(() => {
  // The body would hide the dialog inside it.
  ReactModal.setAppElement(document.createElement('div'))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined
      disconnect = () => undefined
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

test('it lists only people who marked, and stops listening to them', () => {
  const people = peopleOf({
    ana: person('Ana', BRUNO),
    bruno: person('Bruno', BRUNO, false),
    carla: person('Carla', CARLA),
  })
  const { unmount } = openCard(people, both)
  expect(screen.getByText('Carla')).toBeTruthy()
  expect(screen.queryByText('Bruno')).toBeNull()
  // The host's own card is a surprise too.
  expect(screen.queryByText('Ana')).toBeNull()
  expect([...people.listeners.keys()]).toEqual(['bruno'])

  people.mark('bruno')
  expect(screen.getByText('Bruno')).toBeTruthy()
  expect(people.listeners.size).toBe(0)
  unmount()
})

test('leaving the game stops listening to who never marked', () => {
  const people = peopleOf({ bruno: person('Bruno', BRUNO, false) })
  const { unmount } = openCard(people, both)
  expect(people.listeners.size).toBe(1)
  unmount()
  expect(people.listeners.size).toBe(0)
})

test('the same tap never announces someone the host did not choose', () => {
  const people = peopleOf({
    bruno: person('Bruno', BRUNO),
    carla: person('Carla', CARLA),
  })
  const card = openCard(people, both)
  announceLine()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Bruno' }))
  // Bruno uses their own button before the host confirms.
  card.change({ prizes: [prizeOf('Bruno', BRUNO, both.length)] })
  expect(isTicked('Carla')).toBe(false)
  fireEvent.click(confirm())
  expect(screen.getByText('Marca al menos a una persona.')).toBeTruthy()
  expect(database.runTransaction).not.toHaveBeenCalled()
})

test('people who completed with the same number come chosen', () => {
  const people = peopleOf({
    bruno: person('Bruno', BRUNO),
    carla: person('Carla', BRUNO),
  })
  openCard(people, rowOf(BRUNO))
  announceLine()
  expect(screen.getByText(/^Completaron con el/)).toBeTruthy()
  expect(isTicked('Bruno')).toBe(true)
  expect(isTicked('Carla')).toBe(true)
})

test('the dialog leaves with its person, does not come back and keeps the focus', () => {
  const people = peopleOf({
    bruno: person('Bruno', BRUNO),
    carla: person('Carla', CARLA, false),
  })
  const card = openCard(people, both)
  announceLine()
  expect(screen.getByText('¿Anunciar que Bruno tiene línea?')).toBeTruthy()
  card.change({ prizes: [prizeOf('Bruno', BRUNO, both.length)] })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement?.textContent).toBe('Cerca de ganar')

  people.mark('carla')
  expect(screen.getByText('Carla')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('the focus stays when someone claims before the host opens the dialog', () => {
  const people = peopleOf({ bruno: person('Bruno', BRUNO) })
  const card = openCard(people, both)
  act(() => screen.getByRole('button', { name: 'Anunciar línea' }).focus())
  card.change({ prizes: [prizeOf('Bruno', BRUNO, both.length)] })
  expect(document.activeElement?.textContent).toBe('Cerca de ganar')
})

test('the focus stays in browsers that do not focus a clicked button', () => {
  const people = peopleOf({ bruno: person('Bruno', BRUNO) })
  const card = openCard(people, both)
  act(() => screen.getByRole('button', { name: 'Anunciar línea' }).click())
  card.change({ prizes: [prizeOf('Bruno', BRUNO, both.length)] })
  expect(document.activeElement?.textContent).toBe('Cerca de ganar')
})
