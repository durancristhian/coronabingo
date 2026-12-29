import { expect, test } from 'vitest'
import { Player } from '~/interfaces/models/Player'
import { searchPlayers } from '~/utils/searchPlayers'

const players = ['Ana Núñez', 'ana', 'Bruno', 'Mariana Paz'].map(
  name => ({ id: name, name } as Player),
)
const search = (text: string) =>
  searchPlayers(players, text).map(({ player, index }) => [index, player.name])

test.each([
  ['nunez', [[0, 'Ana Núñez']]],
  ['NÚÑEZ', [[0, 'Ana Núñez']]],
  // Some keyboards write the accent as a separate character.
  ['nu\u0301n\u0303ez', [[0, 'Ana Núñez']]],
  [' paz   mariana ', [[3, 'Mariana Paz']]],
  [
    'ana',
    [
      [0, 'Ana Núñez'],
      [1, 'ana'],
      [3, 'Mariana Paz'],
    ],
  ],
  ['ana bruno', []],
  ['.*', []],
])('%j finds the expected people at their list positions', (text, expected) => {
  expect(search(text)).toEqual(expected)
})

test.each(['', '   '])('%j shows everyone', text => {
  expect(search(text)).toHaveLength(players.length)
})
