import { existsSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import BackgroundCells from '~/components/BackgroundCells'
import EmptyCell from '~/components/EmptyCell'
import { BackgroundCellContextProvider } from '~/contexts/BackgroundCell'
import { BACKGROUNDS } from '~/utils/backgroundCatalog'
import { logEvent } from '~/utils/gtag'
import { Translation } from './fixtures'

vi.mock('~/utils/gtag', () => ({ logEvent: vi.fn() }))

const openCard = (language: 'en' | 'es' = 'en') =>
  render(
    <Translation language={language}>
      <BackgroundCellContextProvider
        playNumber={1}
        playerId="ana"
        roomId="room-a"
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

const save = (background: unknown) =>
  window.localStorage.setItem(
    'backgroundCell',
    JSON.stringify({ ana: background }),
  )

const cells = () =>
  screen
    .getAllByTestId('cell')
    .map(cell => cell.firstElementChild as HTMLElement)

const chosen = () =>
  screen
    .getAllByRole('button', { pressed: true })
    .map(option => option.textContent)

beforeEach(() => {
  window.localStorage.clear()
  vi.mocked(logEvent).mockClear()
})

test.each([
  ['a link', { type: 'url', value: 'https://x.test/a.png' }],
  ['several links', { type: 'url', value: ['https://x.test/a.png', '/b'] }],
  ['a link named like a background', { type: 'url', value: 'blue' }],
  ['orange', { type: 'color', value: 'orange' }],
  ['Cremona', { type: 'img', value: 'cremona.png' }],
  [
    'Frameworks',
    {
      type: 'img',
      value: [
        'frameworks/react.png',
        'frameworks/angular.png',
        'frameworks/vue.png',
        'frameworks/svelte.png',
      ],
    },
  ],
  ['Kun Agüero', { type: 'img', value: 'kun-aguero.jpg' }],
  ['something unreadable', 'blue'],
  ['nothing', null],
])('%s saved by an earlier version shows yellow', (_, background) => {
  save(background)
  openCard()
  for (const cell of cells()) {
    expect(cell).toHaveClass('bg-yellow-300')
    expect(cell.style.backgroundImage).toBe('')
  }
  expect(chosen()).toEqual(['Yellow'])
  expect(logEvent).toHaveBeenCalledExactlyOnceWith(
    'player_card_opened',
    expect.objectContaining({ background_key: 'yellow' }),
  )
})

test('the coronavirus chosen in an earlier version stays', () => {
  save({ type: 'img', value: 'coronavirus.gif' })
  openCard()
  expect(chosen()).toEqual(['COVID-19'])
  for (const cell of cells()) {
    expect(cell).toHaveClass('cb-background-coronavirus')
  }
})

test('the pictures of a background take turns, and it stays after coming back', () => {
  const pictures = () => cells().map(cell => cell.style.backgroundImage)
  const { unmount } = openCard()
  fireEvent.click(screen.getByRole('button', { name: 'Christmas' }))
  const shown = pictures()
  expect(new Set(shown.slice(0, 4)).size).toBe(4)
  expect(shown.slice(4)).toEqual(shown.slice(0, 2))

  unmount()
  openCard()
  expect(chosen()).toEqual(['Christmas'])
  expect(pictures()).toEqual(shown)
})

test.each(['en', 'es'] as const)('%s: the options go by name', language => {
  openCard(language)
  const names = screen.getAllByRole('button').map(option => option.textContent!)
  expect(names).toHaveLength(BACKGROUNDS.length)
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, language)))
  expect(names[0]).toBe(language === 'es' ? 'Amarillo' : 'Blue')
})

test('every picture of the catalog exists', () => {
  const pictures = BACKGROUNDS.filter(
    ({ key, type }) => type === 'img' && key !== 'covid_19',
  ).flatMap(({ value }) => value)
  expect(
    pictures.filter(file => !existsSync(`public/background-cells/${file}`)),
  ).toEqual([])
})
