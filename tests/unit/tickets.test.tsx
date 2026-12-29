import React from 'react'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Tickets from '~/components/Tickets'
import { BackgroundCellContextProvider } from '~/contexts/BackgroundCell'
import { Player } from '~/interfaces/models/Player'
import earlierTickets from '~/public/tickets.json'
import ownTickets from '~/public/tickets-v2.json'
import { Translation } from './fixtures'

const showCards = (version?: number) =>
  render(
    <Translation>
      <BackgroundCellContextProvider
        playNumber={1}
        playerId="player"
        roomId="room"
        trackCardOpened={false}
      >
        <Tickets
          player={({ id: 'player', tickets: '1,2' } as unknown) as Player}
          version={version}
        />
      </BackgroundCellContextProvider>
    </Translation>,
  )

const shownNumbers = () =>
  screen
    .getAllByTestId('bingo-card')
    .map(card => card.querySelector('.cb-ticket-grid')?.textContent)

const numbersIn = (catalog: (number | null)[][]) =>
  catalog.slice(0, 2).map(card => card.filter(Boolean).join(''))

test('a game without a version keeps the earlier cards', () => {
  showCards()
  expect(shownNumbers()).toEqual(numbersIn(earlierTickets))
})

test('a game with version 2 shows our own cards', () => {
  showCards(2)
  expect(shownNumbers()).toEqual(numbersIn(ownTickets))
})

test('an unknown version offers to reload instead of showing other cards', () => {
  showCards(3)
  expect(screen.queryByTestId('bingo-card')).toBeNull()
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
})
