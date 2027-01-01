import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import GameTable from '~/components/GameTable'
import PhysicalDrawBoard from '~/components/PhysicalDrawBoard'
import { Player } from '~/interfaces/models/Player'
import { Prize, Room } from '~/interfaces/models/Room'
import { database } from './database'
import { roomFixture, Translation } from './fixtures'

let server: Room
interface Save {
  /** Runs it against the server and tells the host. */
  confirm: () => Promise<void>
  reject: () => Promise<void>
}
let saves: Save[]

/** The screen only gets the rooms the test shows. */
function openBoard(selectedNumbers: number[] = []) {
  server = roomFixture({
    readyToPlay: true,
    bingoSpinner: false,
    selectedNumbers,
  })
  const page = (room: Room) => (
    <Translation>
      <GameTable isAdmin player={{ id: 'host' } as Player} room={room} />
    </Translation>
  )
  const view = render(page(server))
  return {
    close: view.unmount,
    show: (changes: Partial<Room> = {}) =>
      view.rerender(page({ ...server, ...changes })),
  }
}

const cell = (number: number) =>
  screen.getByRole('button', { name: String(number) })
const tap = (number: number) => fireEvent.click(cell(number))
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))
/** Taps a called number and accepts the question. */
const remove = (number: number) => {
  tap(number)
  press(`Remove ${number}`)
}
const pressed = () =>
  screen
    .getAllByRole('button', { pressed: true })
    .map(node => Number(node.textContent))
const noneIsPressed = () =>
  expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  saves = []
  database.runTransaction.mockImplementation(
    operation =>
      new Promise((resolve, reject) => {
        saves.push({
          confirm: () =>
            act(async () =>
              resolve(
                await operation({
                  get: async () => ({ data: () => server }),
                  update: (_ref: unknown, changes: Partial<Room>) => {
                    server = { ...server, ...changes }
                  },
                }),
              ),
            ),
          reject: () => act(async () => reject(new Error('unavailable'))),
        })
      }),
  )
})

test('a tap shows at once and stays until the room brings it', async () => {
  const game = openBoard([4])
  tap(7)
  expect(pressed()).toEqual([4, 7])
  // The balls everyone sees still wait for the room.
  expect(screen.getAllByTestId('called-number')).toHaveLength(1)

  await saves[0].confirm()
  expect(pressed()).toEqual([4, 7])
  expect(screen.getAllByTestId('called-number')).toHaveLength(1)
  game.show({ selectedNumbers: [4], soundToPlay: 'late.mp3' })
  expect(pressed()).toEqual([4, 7])
  game.show()
  expect(pressed()).toEqual([4, 7])
  expect(screen.getAllByTestId('called-number')).toHaveLength(2)
  expect(server.selectedNumbers).toEqual([7, 4])
})

test('quick taps are saved one at a time and in order', async () => {
  openBoard()
  tap(7)
  tap(8)
  tap(9)
  expect(pressed()).toEqual([7, 8, 9])
  expect(saves).toHaveLength(1)
  await saves[0].confirm()
  await saves[1].confirm()
  await saves[2].confirm()
  expect(server.selectedNumbers).toEqual([9, 8, 7])
  // The room has not brought any of them yet.
  expect(pressed()).toEqual([7, 8, 9])
})

test('a called number stays until its removal is confirmed', async () => {
  openBoard([7, 4])
  tap(4)
  const dialog = screen.getByRole('dialog', { name: 'Remove 4?' })
  expect(dialog.getAttribute('aria-describedby')).toBe(
    screen.getByText(/for everyone in the room/).parentElement!.id,
  )
  expect(pressed()).toEqual([4, 7])
  press('Close')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(pressed()).toEqual([4, 7])
  expect(saves).toHaveLength(0)

  remove(4)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(pressed()).toEqual([7])
  await saves[0].confirm()
  expect(server.selectedNumbers).toEqual([7])
})

test('a called number among quick taps does not disturb the new ones', async () => {
  openBoard([4])
  tap(7)
  tap(8)
  tap(4)
  await saves[0].confirm()
  press('Close')
  tap(9)
  expect(pressed()).toEqual([4, 7, 8, 9])
  await saves[1].confirm()
  await saves[2].confirm()
  expect(saves).toHaveLength(3)
  expect(server.selectedNumbers).toEqual([9, 8, 7, 4])
})

test('confirming never calls a number that another host already removed', async () => {
  const game = openBoard([7, 4])
  tap(4)
  server = { ...server, selectedNumbers: [7] }
  game.show()
  press('Remove 4')
  expect(pressed()).toEqual([7])
  await saves[0].confirm()
  expect(server.selectedNumbers).toEqual([7])
})

test('removing a number works even before it is saved', async () => {
  const game = openBoard()
  tap(7)
  remove(7)
  noneIsPressed()
  await saves[0].confirm()
  game.show()
  noneIsPressed()
  await saves[1].confirm()
  noneIsPressed()
  expect(server.selectedNumbers).toEqual([])
  game.show()
  noneIsPressed()
})

test('a failed save removes every unsaved tap and shows the error', async () => {
  openBoard([4])
  tap(7)
  tap(8)
  await saves[0].reject()
  expect(pressed()).toEqual([4])
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(saves).toHaveLength(1)

  // Trying again works and takes the error away.
  tap(7)
  expect(screen.queryByRole('alert')).toBeNull()
  await saves[1].confirm()
  expect(server.selectedNumbers).toEqual([7, 4])
})

test('taps from a restarted game disappear and never reach the next', async () => {
  const game = openBoard()
  tap(7)
  tap(8)
  server = { ...server, selectedNumbers: [], timesPlayed: 2 }
  await saves[0].confirm()
  noneIsPressed()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(saves).toHaveLength(1)
  game.show()
  noneIsPressed()
  expect(server.selectedNumbers).toEqual([])
})

test('the next game starts empty while a tap from the last one is pending', async () => {
  const game = openBoard()
  tap(7)
  server = { ...server, selectedNumbers: [], timesPlayed: 2 }
  game.show()
  noneIsPressed()
  tap(9)
  await saves[0].confirm()
  expect(pressed()).toEqual([9])
  await saves[1].confirm()
  expect(server.selectedNumbers).toEqual([9])
})

test('a correction from another host wins once it arrives', async () => {
  const game = openBoard()
  tap(7)
  await saves[0].confirm()
  game.show()
  game.show({ selectedNumbers: [] })
  noneIsPressed()
})

test('a correction wins even if our tap is confirmed after it', async () => {
  const game = openBoard()
  tap(7)
  game.show({ selectedNumbers: [7] })
  game.show({ selectedNumbers: [] })
  await saves[0].confirm()
  noneIsPressed()
})

test('a number undone elsewhere before the room brought it does not stay called', async () => {
  vi.useFakeTimers()
  const game = openBoard([4])
  tap(7)
  await saves[0].confirm()
  // Our number and its correction arrive as one update, with the old list.
  game.show({ selectedNumbers: [4] })
  act(() => void vi.advanceTimersByTime(9900))
  expect(pressed()).toEqual([4, 7])
  act(() => void vi.advanceTimersByTime(200))
  expect(pressed()).toEqual([4])
  expect(screen.queryByRole('alert')).toBeNull()

  // If it was only late, asking again keeps it called.
  tap(7)
  await saves[1].confirm()
  expect(server.selectedNumbers).toEqual([7, 4])
  game.show()
  expect(pressed()).toEqual([4, 7])
})

test('a newer room is not hidden when it arrives before our confirmation', async () => {
  const game = openBoard()
  tap(7)
  // Ours and a later number from another host arrive together.
  game.show({ selectedNumbers: [8, 7] })
  await saves[0].confirm()
  expect(pressed()).toEqual([7, 8])
})

test('numbers from two hosts are all kept, whichever arrives first', async () => {
  const game = openBoard()
  tap(7)
  server = { ...server, selectedNumbers: [9] }
  await saves[0].confirm()
  expect(pressed()).toEqual([7, 9])
  game.show({ selectedNumbers: [9] })
  expect(pressed()).toEqual([7, 9])
  game.show({ selectedNumbers: [8, 7, 9] })
  expect(pressed()).toEqual([7, 8, 9])
})

test('removing a number says which prizes it takes away', () => {
  const prize = (name: string, type: Prize['type'], numbers: number[]) => ({
    game: 1,
    name,
    newest: 9,
    numbers,
    playerId: name,
    turn: 5,
    type,
  })
  const game = openBoard([9, 8, 7, 6, 5])
  const ask = (number: number) => {
    tap(number)
    const text = screen.getByRole('dialog').textContent
    press('Close')
    return text
  }
  const ana = prize('Ana', 'line', [5, 6])
  game.show({ prizes: [ana], timesPlayed: 1 })
  expect(ask(9)).not.toContain('no longer count')
  expect(ask(5)).toContain(
    "Ana's line will no longer count and can be claimed again.",
  )

  // Someone else keeps it, and then a bingo closes it.
  for (const other of ['line', 'bingo'] as const) {
    game.show({ prizes: [ana, prize('Eva', other, [7, 8])], timesPlayed: 1 })
    expect(ask(5)).toContain("Ana's line will no longer count.")
  }
  game.show({
    prizes: [ana, prize('Eva', 'bingo', [5, 7])],
    timesPlayed: 1,
  })
  expect(ask(5)).toContain(
    "Ana's line will no longer count and can be claimed again." +
      "Eva's bingo will no longer count and can be claimed again.",
  )
})

test('a save confirmed right after the room renders stays shown', async () => {
  // `act`, or a quick render, would leave no moment between it and its effects.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  const confirm: ((numbers: number[]) => void)[] = []
  database.runTransaction.mockImplementation(
    () => new Promise(resolve => confirm.push(resolve)),
  )
  const SlowDevice = () => {
    const start = performance.now()
    while (performance.now() - start < 10);
    return null
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  const show = (selectedNumbers: number[]) =>
    root.render(
      <Translation>
        <PhysicalDrawBoard
          room={roomFixture({
            readyToPlay: true,
            bingoSpinner: false,
            selectedNumbers,
          })}
        />
        <SlowDevice />
      </Translation>,
    )
  const isPressed = (number: number) =>
    container
      .querySelectorAll('button')
      [number - 1]?.getAttribute('aria-pressed') === 'true'
  const settle = () => new Promise(resolve => setTimeout(resolve, 60))
  const click = (number: number) =>
    container
      .querySelectorAll('button')
      [number - 1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
  document.body.append(container)
  onTestFinished(() => {
    root.unmount()
    container.remove()
  })

  show([])
  await settle()
  click(7)
  click(8)
  await settle()
  confirm[0]([7])
  await settle()

  // Runs once the room is on screen and before its effects.
  const observer = new MutationObserver(() => {
    if (isPressed(9)) confirm[1]([8, 9, 7])
  })
  observer.observe(container, { attributes: true, subtree: true })
  show([9, 7])
  await settle()
  expect([7, 8, 9].map(isPressed)).toEqual([true, true, true])
})

test('a silent connection stops showing the tap, and saving it brings it back', async () => {
  vi.useFakeTimers()
  const game = openBoard([4])
  tap(7)
  act(() => void vi.advanceTimersByTime(5000))
  tap(8)
  act(() => void vi.advanceTimersByTime(4900))
  expect(pressed()).toEqual([4, 7, 8])
  act(() => void vi.advanceTimersByTime(200))
  expect(pressed()).toEqual([4])
  expect(screen.getByRole('alert')).toBeTruthy()

  // Taps stay in order behind the one that is stuck.
  tap(8)
  remove(8)
  expect(pressed()).toEqual([4])
  expect(saves).toHaveLength(1)
  for (let index = 0; index < 4; index++) await saves[index].confirm()
  game.show()
  expect(server.selectedNumbers).toEqual([7, 4])
  expect(pressed()).toEqual([4, 7])
  expect(screen.queryByRole('alert')).toBeNull()
})

test('leaving the page still saves what was tapped', async () => {
  const game = openBoard()
  tap(7)
  tap(8)
  game.close()
  await saves[0].confirm()
  await saves[1].confirm()
  expect(server.selectedNumbers).toEqual([8, 7])
})
