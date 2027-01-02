import { act, render, renderHook, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import Toasts from '~/components/Toasts'
import useToast from '~/hooks/useToast'
import { Translation } from './fixtures'

beforeEach(() => {
  vi.useFakeTimers()
})

function setup() {
  render(<Toasts />, { wrapper: Translation })
  return renderHook(() => useToast(), { wrapper: Translation }).result.current
}

const wait = (milliseconds: number) =>
  act(async () => vi.advanceTimersByTimeAsync(milliseconds))
/** React sees the change first, and then the toast takes a moment to leave. */
const settle = async () => {
  await wait(100)
  await wait(300)
}
/** From the top of the screen to the bottom. */
const shown = () =>
  screen
    .queryAllByRole('listitem')
    .map(({ textContent }) => textContent)
    .reverse()

const SAVING = 'Setting up room...'
const ERROR = "We couldn't save the room. Try again."
const COPIED = 'Copied to clipboard.'

test('an error closes by itself after ten seconds', async () => {
  const { createToast } = setup()
  createToast('admin:error', 'error')
  await wait(9900)
  expect(shown()).toEqual([ERROR])
  await settle()
  expect(shown()).toEqual([])
})

test('a saving message waits for its result, which then closes by itself', async () => {
  const { createToast, updateToast } = setup()
  const id = createToast('admin:saving', 'information')
  await wait(60000)
  expect(shown()).toEqual([SAVING])
  updateToast('admin:error', 'error', id)
  await wait(9900)
  expect(shown()).toEqual([ERROR])
  await settle()
  expect(shown()).toEqual([])
})

test('the result shows even if the saving message was closed before', async () => {
  const { createToast, dismissToast, updateToast } = setup()
  const id = createToast('admin:saving', 'information')
  await wait(100)
  dismissToast(id)
  await settle()
  expect(shown()).toEqual([])
  updateToast('admin:error', 'error', id)
  await wait(100)
  expect(shown()).toEqual([ERROR])
})

test('a message with its own time keeps it', async () => {
  const { createToast } = setup()
  createToast('common:copied', 'information', 2000)
  await wait(1900)
  expect(shown()).toEqual([COPIED])
  await settle()
  expect(shown()).toEqual([])
})

test('changes at the same moment are all shown', async () => {
  const { createToast, dismissToast, updateToast } = setup()
  const closed = createToast('common:close', 'information')
  const saving = createToast('admin:saving', 'information')
  await wait(100)
  expect(shown()).toEqual(['Close', SAVING])

  updateToast('admin:error', 'error', saving)
  dismissToast(closed)
  createToast('common:copied', 'success')
  await settle()
  expect(shown()).toEqual([ERROR, COPIED])

  createToast('common:close', 'success')
  dismissToast(saving)
  await settle()
  expect(shown()).toEqual([COPIED, 'Close'])
})

test('the oldest one stays in view under many others', async () => {
  const { createClosableToast, createToast } = setup()
  createClosableToast('playerId:no-connection')
  for (let count = 0; count < 4; count++) createToast('admin:error', 'error')
  await wait(100)
  const toasts = screen.getAllByRole('listitem')
  expect(toasts).toHaveLength(5)
  for (const toast of toasts) expect(toast.dataset.visible).toBe('true')
})
