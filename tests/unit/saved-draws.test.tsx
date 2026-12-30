import { act, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import GameTable from '~/components/GameTable'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { database } from './database'
import { roomFixture, Translation } from './fixtures'

const playing = { readyToPlay: true, selectedNumbers: [7], streamerView: true }
let server: Room

/** The screen only gets the rooms the test shows, as with a dead listener. */
function openGame(changes: Partial<Room> = {}) {
  server = roomFixture({ ...playing, ...changes })
  const page = (room: Room) => (
    <Translation>
      <GameTable isAdmin player={{ id: 'host' } as Player} room={room} />
    </Translation>
  )
  const view = render(page(server))
  return {
    show: (shown: Partial<Room>) =>
      view.rerender(page({ ...server, ...shown })),
  }
}
const nextNumber = () => screen.getByRole('button', { name: 'Next number' })
const draw = () => act(async () => void fireEvent.click(nextNumber()))
const called = () =>
  screen.queryAllByTestId('called-number').map(node => Number(node.textContent))

let confirm: (() => void) | undefined
const drawAndHoldConfirmation = async () => {
  const held = new Promise<void>(resolve => (confirm = resolve))
  const save = database.runTransaction.getMockImplementation()
  database.runTransaction.mockImplementationOnce(async operation => {
    const result = await save?.(operation)
    await held
    return result
  })
  await draw()
}

beforeEach(() => {
  // Without canvas the plain numbers show at once.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  database.runTransaction.mockImplementation(operation =>
    operation({
      get: async () => ({ data: () => server }),
      update: (_ref: unknown, changes: Partial<Room>) => {
        server = { ...server, ...changes }
      },
    }),
  )
})

test('a saved draw shows without waiting for the room, and so does the next', async () => {
  openGame()
  await draw()
  expect(called()).toHaveLength(2)
  expect(called()).toEqual(server.selectedNumbers)
  expect(nextNumber()).toHaveAttribute('aria-disabled', 'false')
  await draw()
  expect(called()).toHaveLength(3)
  expect(called()).toEqual(server.selectedNumbers)
})

test('rooms from before a draw neither hide nor reorder numbers', async () => {
  const game = openGame()
  await draw()
  const first = server.selectedNumbers
  await draw()
  const both = server.selectedNumbers
  // The same old room again, as when the connection is reported lost.
  for (const selectedNumbers of [[7], [], first, both, [...both]]) {
    game.show({ selectedNumbers, soundToPlay: 'late.mp3' })
    expect(called()).toEqual(both)
  }
})

test('a draw from another host wins, before and after ours', async () => {
  const game = openGame()
  server = { ...server, selectedNumbers: [9, 7] }
  await draw()
  const ours = server.selectedNumbers
  expect(ours.slice(1)).toEqual([9, 7])
  expect(called()).toEqual(ours)
  game.show({ selectedNumbers: [9, 7] })
  expect(called()).toEqual(ours)
  const theirs = [ours[0] === 90 ? 89 : 90, ...ours]
  game.show({ selectedNumbers: theirs })
  expect(called()).toEqual(theirs)
})

test('a correction wins once the room brought the draw', async () => {
  const game = openGame()
  await draw()
  game.show({})
  game.show({ selectedNumbers: [7] })
  expect(called()).toEqual([7])
})

test('a correction wins even if our draw is confirmed after it', async () => {
  const game = openGame()
  await drawAndHoldConfirmation()
  game.show({})
  game.show({ selectedNumbers: [7] })
  await act(async () => confirm?.())
  expect(called()).toEqual([7])
})

test('a correction of an earlier number wins without having seen the draw', async () => {
  const game = openGame({ selectedNumbers: [8, 7] })
  await draw()
  game.show({ selectedNumbers: [server.selectedNumbers[0], 7] })
  expect(called()).toEqual([server.selectedNumbers[0], 7])
  game.show({ selectedNumbers: [8] })
  expect(called()).toEqual([8])
})

test('a new game wins over a draw from the previous one', async () => {
  const game = openGame()
  await draw()
  expect(called()).toHaveLength(2)
  game.show({ selectedNumbers: [], timesPlayed: 2 })
  expect(called()).toEqual([])
})

test('a new game wins even if the draw is confirmed after it', async () => {
  const game = openGame()
  await drawAndHoldConfirmation()
  game.show({ selectedNumbers: [], timesPlayed: 2 })
  await act(async () => confirm?.())
  expect(called()).toEqual([])
  // The next game may draw the same number again.
  server = { ...server, selectedNumbers: [], timesPlayed: 2 }
  await draw()
  expect(called()).toEqual(server.selectedNumbers)
  expect(called()).toHaveLength(1)
})

test('a physical board still shows only what the room brings', async () => {
  const game = openGame({ bingoSpinner: false })
  await act(
    async () => void fireEvent.click(screen.getByRole('button', { name: '9' })),
  )
  expect(server.selectedNumbers).toEqual([9, 7])
  expect(called()).toEqual([7])
  game.show({})
  expect(called()).toEqual([9, 7])
})
