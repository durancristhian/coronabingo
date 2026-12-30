import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Pato from '~/components/Pato'
import Sounds from '~/components/Sounds'
import { Room } from '~/interfaces/models/Room'
import { roomFixture, Translation } from './fixtures'
import { database } from './database'

function audioBoundary(playback = Promise.resolve()) {
  const sounds: {
    duration: number
    play: ReturnType<typeof vi.fn>
    pause: ReturnType<typeof vi.fn>
    remove: ReturnType<typeof vi.fn>
    volume: number
    onended: (() => void) | null
    onerror: (() => void) | null
    onplaying: (() => void) | null
    onwaiting: (() => void) | null
  }[] = []
  vi.stubGlobal(
    'Audio',
    class {
      duration = sounds.length ? 10 : 1
      volume = 0
      play = vi.fn(() => playback)
      pause = vi.fn()
      remove = vi.fn()
      onended = null
      onerror = null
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

test('a sound already playing is not cut when the host ends', async () => {
  const { after, cleared, receive, sounds } = soundTimeline()
  await after(500)
  sounds[0].onplaying?.()
  await after(500)
  receive(cleared)
  await after(10000)
  expect(sounds[0].pause).not.toHaveBeenCalled()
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
  vi.useFakeTimers()
  const sounds = audioBoundary()
  const update = vi.fn().mockResolvedValue(undefined)
  const ref = ({ update } as unknown) as Room['ref']
  const view = render(
    <Sounds isAdmin room={roomFixture({ ref, soundToPlay: 'A' })} />,
  )
  await act(async () => {
    await Promise.resolve()
  })
  view.rerender(
    <Sounds
      isAdmin
      room={roomFixture({ ref, soundToPlay: 'B', timesPlayed: 2 })}
    />,
  )
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1001)
  })
  expect(update).not.toHaveBeenCalled()
  expect(sounds[0].pause).toHaveBeenCalled()
})

test('finishing a sound only clears the command that is still current', async () => {
  const { default: roomApi } = await import('~/models/room')
  const old = roomFixture({ soundToPlay: 'A', soundCommandId: 'old' })
  let current = { ...old, soundCommandId: 'new' }
  database.runTransaction.mockImplementation(async operation =>
    operation({
      get: async () => ({ data: () => current }),
      update: (_ref: unknown, changes: Partial<Room>) => {
        current = { ...current, ...changes }
      },
    }),
  )
  await roomApi.clearSound(old)
  expect(current.soundToPlay).toBe('A')
  await roomApi.clearSound(current)
  expect(current.soundToPlay).toBe('')
})

test('media completion releases the current command and unmount pauses playback', async () => {
  const sounds = audioBoundary()
  const room = roomFixture({ soundToPlay: 'A', soundCommandId: 'current' })
  let command = room.soundToPlay
  database.runTransaction.mockImplementation(async operation =>
    operation({
      get: async () => ({ data: () => room }),
      update: (_ref: unknown, changes: Partial<Room>) => {
        command = changes.soundToPlay || ''
      },
    }),
  )
  const view = render(<Sounds isAdmin room={room} />)
  await act(async () => {
    sounds[0].onended?.()
  })
  expect(command).toBe('')
  view.unmount()
  expect(sounds[0].pause).toHaveBeenCalled()
})

test('sound completion retries after reconnecting without touching a newer command', async () => {
  const sounds = audioBoundary()
  const room = roomFixture({ soundToPlay: 'A', soundCommandId: 'current' })
  let command = 'A'
  database.runTransaction.mockRejectedValueOnce(new Error('Client offline'))
  const view = render(<Sounds isAdmin room={room} />)
  await act(async () => {
    sounds[0].onended?.()
  })
  database.runTransaction.mockImplementation(async operation =>
    operation({
      get: async () => ({ data: () => room }),
      update: (_ref: unknown, changes: Partial<Room>) => {
        command = changes.soundToPlay || ''
      },
    }),
  )
  await act(async () => {
    window.dispatchEvent(new Event('online'))
  })
  expect(command).toBe('')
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
