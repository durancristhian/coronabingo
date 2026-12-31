import { fireEvent, render, screen } from '@testing-library/react'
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

test.each([
  'https://res.test/upload/w_200,h_200/a.jpg',
  'data:image/png;base64,iVBORw0KGgo=',
  'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
])('a link with a comma stays whole: %s', link => {
  openCard()
  type(link)
  expect(images()).toEqual(Array(6).fill(link))
})

test('links with commas can take turns too', () => {
  const withComma = 'https://res.test/upload/w_200,h_200/a.jpg'
  openCard()
  type(`${withComma}, ${b}`)
  expect(images().slice(0, 3)).toEqual([withComma, b, withComma])
})

test.each(['data:image/png;base64,iVBORw0KGgo=', b])(
  'a link and an extra comma can come before %s',
  link => {
    openCard()
    type(`${a},,${link}`)
    expect(images().slice(0, 3)).toEqual([a, link, a])
  },
)

test.each([
  ['several links', [a, ` ${b}`, '//x.test/c.png'], [a, b, '//x.test/c.png']],
  ['links in quotes', [`"${a}"`, `"${b}"`], [a, b]],
  ['addresses in this site', ['/a.png', '/b.png'], ['/a.png', '/b.png']],
  ['a comma at the end', [a, ''], [a, '']],
  [
    'a link that used to be cut at its comma',
    ['https://res.test/w_2', 'h_2/a.jpg'],
    ['https://res.test/w_2,h_2/a.jpg'],
  ],
])('%s saved by an earlier version still show', (_, value, shown) => {
  window.localStorage.setItem(
    'backgroundCell',
    JSON.stringify({ ana: { type: 'url', value } }),
  )
  openCard()
  expect(images().slice(0, shown.length)).toEqual(shown)
  expect(screen.getByRole('textbox')).toHaveValue(value.join())
})

test('a link equal to the inner name of a background does not select it', () => {
  openCard()
  const yellow = screen.getByRole('button', { name: 'Yellow' })
  expect(yellow).toHaveAttribute('aria-pressed', 'true')
  type('yellow')
  expect(yellow).toHaveAttribute('aria-pressed', 'false')
})
