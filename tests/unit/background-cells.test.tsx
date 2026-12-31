import { fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { beforeEach, expect, test } from 'vitest'
import BackgroundCells from '~/components/BackgroundCells'
import EmptyCell from '~/components/EmptyCell'
import { BackgroundCellContextProvider } from '~/contexts/BackgroundCell'
import { Translation } from './fixtures'

const openCard = () =>
  render(
    <Translation>
      <BackgroundCellContextProvider
        playNumber={1}
        playerId="ana"
        roomId="room-a"
        trackCardOpened={false}
      >
        <BackgroundCells />
        {Array.from({ length: 6 }, (_, index) => (
          <div data-testid="cell" key={index}>
            <EmptyCell index={index} />
          </div>
        ))}
      </BackgroundCellContextProvider>
    </Translation>,
  )

const type = (value: string) =>
  fireEvent.change(screen.getByRole('textbox'), { target: { value } })

/** The address each empty cell shows, without the CSS around it. */
const images = () =>
  screen
    .getAllByTestId('cell')
    .map(cell =>
      (cell.firstElementChild as HTMLElement).style.backgroundImage
        .replace(/^url\("(.*)"\)$/, '$1')
        .replace(/\\(.)/g, '$1'),
    )

beforeEach(() => window.localStorage.clear())

const a = 'https://x.test/a.png'
const b = 'https://x.test/b.png'
const c = 'https://x.test/c.png'

test('three links take turns in order', () => {
  openCard()
  type([a, b, c].join())
  expect(images()).toEqual([a, b, c, a, b, c])
})

test.each([
  ['parentheses', 'https://x.test/Bingo_(game).png'],
  ['a space', 'https://x.test/bingo game.png'],
  ['quotes', `https://x.test/it's "bingo".png`],
])('a link with %s shows its image', (_, link) => {
  openCard()
  type(link)
  expect(images()[0]).toBe(link)
})

test('a link pasted inside quotes still shows its image', () => {
  openCard()
  type(`"${a}"`)
  expect(images()[0]).toBe(a)
})
