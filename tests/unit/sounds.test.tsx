import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Pato from '~/components/Pato'
import Sounds from '~/components/Sounds'
import { Room } from '~/interfaces/models/Room'
import { roomFixture, Translation } from './fixtures'
import { database, storedRoom } from './database'

function audioBoundary(playback = Promise.resolve()) {
  const sounds: {
    play: ReturnType<typeof vi.fn>
    pause: ReturnType<typeof vi.fn>
    onended: (() => void) | null
    onplaying: (() => void) | null
    onwaiting: (() => void) | null
  }[] = []
  vi.stubGlobal(
    'Audio',
    class {
      play = vi.fn(() => playback)
      pause = vi.fn()
      remove = vi.fn()
      onended = null
      onplaying = null
      onwaiting = null
      constructor() {
        sounds.push(this)
      }
    },
  )
  return sounds
}

// Each step says how long after the previous one it happens.
function soundTimeline(isAdmin = false, playback = Promise.resolve()) {
  vi.useFakeTimers()
  const sounds = audioBoundary(playback)
  const show = (changes: Partial<Room>) => (
    <Sounds isAdmin={isAdmin} room={roomFixture(changes)} />
  )
  const cleared = { soundToPlay: '', soundCommandId: '' }
  const view = render(show({ soundToPlay: 'A', soundCommandId: '1' }))
  return {
    cleared,
    sounds,
    after: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    receive: (changes: Partial<Room>) => view.rerender(show(changes)),
    unmount: view.unmount,
  }
}

test('a sound that starts within three seconds plays whole after the host ends', async () => {
  const { after, cleared, receive, sounds } = soundTimeline()
  await after(1000)
  receive(cleared)
  await after(1900)
  sounds[0].onplaying?.()
  await after(10000)
  expect(sounds[0].pause).not.toHaveBeenCalled()
  sounds[0].onended?.()
  expect(database.runTransaction).not.toHaveBeenCalled()
})

test.each([true, false])(
  'a sound that would start later is discarded, host cleared it: %s',
  async hostEnded => {
    const { after, cleared, receive, sounds } = soundTimeline()
    if (hostEnded) receive(cleared)
    await after(2999)
    expect(sounds[0].pause).not.toHaveBeenCalled()
    await after(1)
    expect(sounds[0].pause).toHaveBeenCalled()
  },
)

test('a sound that starts before its overdue timer runs is discarded', () => {
  const { sounds } = soundTimeline()
  // A blocked page: time passes and no timer runs.
  vi.spyOn(performance, 'now').mockReturnValueOnce(performance.now() + 3001)
  sounds[0].onplaying?.()
  expect(sounds[0].pause).toHaveBeenCalled()
})

test('a sound cut by the connection resumes only within three seconds', async () => {
  const { after, cleared, receive, sounds } = soundTimeline()
  sounds[0].onplaying?.()
  receive(cleared)
  await after(5000)
  sounds[0].onwaiting?.()
  await after(2900)
  sounds[0].onplaying?.()
  await after(5000)
  expect(sounds[0].pause).not.toHaveBeenCalled()
  sounds[0].onwaiting?.()
  await after(3000)
  expect(sounds[0].pause).toHaveBeenCalled()
})

test.each([
  ['a new sound', { soundToPlay: 'B', soundCommandId: '2' }],
  ['the same sound again', { soundToPlay: 'A', soundCommandId: '2' }],
  ['a new game', { soundToPlay: '', soundCommandId: '', timesPlayed: 2 }],
  ['another room', { soundToPlay: '', soundCommandId: '', id: 'room-b' }],
  ['leaving', null],
])('%s silences a cleared sound, even downloading', async (_, changes) => {
  for (const started of [true, false]) {
    const { after, cleared, receive, sounds, unmount } = soundTimeline()
    await after(1000)
    if (started) sounds[0].onplaying?.()
    receive(cleared)
    expect(sounds[0].pause).not.toHaveBeenCalled()
    if (changes) receive(changes)
    else unmount()
    expect(sounds[0].pause).toHaveBeenCalled()
    expect(sounds[0].onplaying).toBeNull()
    const next = sounds.length - 1
    expect(next).toBe(changes?.soundToPlay ? 1 : 0)
    if (next) expect(sounds[next].pause).not.toHaveBeenCalled()
    unmount()
  }
})

test('the host clears once a command it discarded as late', async () => {
  database.runTransaction.mockResolvedValue(undefined)
  let reject: (error: Error) => void = () => undefined
  const playback = new Promise<void>((_, fail) => (reject = fail))
  const { after } = soundTimeline(true, playback)
  await after(2999)
  expect(database.runTransaction).not.toHaveBeenCalled()
  await after(1)
  expect(database.runTransaction).toHaveBeenCalledTimes(1)
  // Stopping a download makes the browser reject its pending play().
  reject(new Error('Aborted'))
  await after(5000)
  expect(database.runTransaction).toHaveBeenCalledTimes(1)
  window.dispatchEvent(new Event('online'))
  expect(database.runTransaction).toHaveBeenCalledTimes(2)
})

test('a retired sound cannot clear the sound of the next game', async () => {
  database.runTransaction.mockResolvedValue(undefined)
  let reject: (error: Error) => void = () => undefined
  const playback = new Promise<void>((_, fail) => (reject = fail))
  const { after, receive } = soundTimeline(true, playback)
  receive({ soundToPlay: 'B', soundCommandId: '2', timesPlayed: 2 })
  // Both sounds fail, and only the current one may clear the room.
  reject(new Error('Aborted'))
  await after(0)
  expect(database.runTransaction).toHaveBeenCalledTimes(1)
})

test('finishing a sound only clears the command that is still current', async () => {
  const { default: roomApi } = await import('~/models/room')
  const old = roomFixture({ soundToPlay: 'A', soundCommandId: 'old' })
  const stored = storedRoom({ ...old, soundCommandId: 'new' })
  await roomApi.clearSound(old)
  expect(stored.read().soundToPlay).toBe('A')
  await roomApi.clearSound(stored.read())
  expect(stored.read().soundToPlay).toBe('')
})

test('sound completion retries after reconnecting without touching a newer command', async () => {
  const sounds = audioBoundary()
  const room = roomFixture({ soundToPlay: 'A', soundCommandId: 'current' })
  database.runTransaction.mockRejectedValueOnce(new Error('Client offline'))
  const view = render(<Sounds isAdmin room={room} />)
  await act(async () => {
    sounds[0].onended?.()
  })
  const stored = storedRoom(room)
  await act(async () => {
    window.dispatchEvent(new Event('online'))
  })
  expect(stored.read().soundToPlay).toBe('')
  view.unmount()
  const count = database.runTransaction.mock.calls.length
  window.dispatchEvent(new Event('online'))
  expect(database.runTransaction.mock.calls).toHaveLength(count)
})

test('a sound that is still playing cannot be replaced', () => {
  const update = vi.fn().mockResolvedValue(undefined)
  const ref = ({ update } as unknown) as Room['ref']
  render(
    <Translation language="en">
      <Pato extraSounds={false} room={roomFixture({ ref, soundToPlay: 'A' })} />
    </Translation>,
  )
  const [button] = screen.getAllByRole('button')
  expect(button).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(button)
  expect(update).not.toHaveBeenCalled()
})

test('each sound button has its own id', () => {
  const { container } = render(
    <Translation>
      <Pato extraSounds room={roomFixture()} />
    </Translation>,
  )
  const ids = Array.from(container.querySelectorAll('[id]'), ({ id }) => id)
  expect(ids).toHaveLength(screen.getAllByRole('button').length)
  expect(new Set(ids).size).toBe(ids.length)
})
