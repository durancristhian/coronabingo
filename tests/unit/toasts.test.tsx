import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import Toasts from '~/components/Toasts'
import useToast from '~/hooks/useToast'
import { Translation } from './fixtures'

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom has no pointers to capture.
  Element.prototype.setPointerCapture = () => undefined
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

test('a toast that was touched closes on time, and so do the next ones', async () => {
  const { createToast } = setup()
  createToast('common:copied', 'information', 2000)
  await wait(100)
  const toast = screen.getByRole('listitem')
  // A tap also counts as the mouse coming in, and no mouse leaves afterwards.
  fireEvent.mouseEnter(toast)
  fireEvent.pointerDown(toast)
  fireEvent.pointerCancel(toast)
  await wait(2000)
  await settle()
  expect(shown()).toEqual([])
  createToast('common:copied', 'information', 2000)
  await wait(2000)
  await settle()
  expect(shown()).toEqual([])
})

test('a swipe closes a toast that was scrolled before', async () => {
  const { createToast } = setup()
  createToast('admin:error', 'error')
  await wait(100)
  const toast = screen.getByRole('listitem')
  const drag = (x: number, y: number) => {
    fireEvent.pointerDown(toast, { clientX: 200, clientY: 200 })
    fireEvent.pointerMove(toast, { clientX: 200 + x / 2, clientY: 200 + y / 2 })
    fireEvent.pointerMove(toast, { clientX: 200 + x, clientY: 200 + y })
  }
  drag(0, -60)
  fireEvent.pointerCancel(toast)
  await settle()
  expect(shown()).toEqual([ERROR])
  drag(-60, 0)
  fireEvent.pointerUp(toast)
  await settle()
  expect(shown()).toEqual([])
})

test('a toast never takes the focus from the field someone went to', async () => {
  render(
    <>
      <button>Before</button>
      <input />
    </>,
  )
  const { createClosableToast, createToast } = setup()
  const before = screen.getByRole('button', { name: 'Before' })
  const field = screen.getByRole('textbox')
  createClosableToast('playerId:no-connection')
  createToast('admin:error', 'error')
  await wait(100)

  before.focus()
  act(() => screen.getAllByRole('listitem')[0].focus())
  act(() => field.focus())
  expect(field).toHaveFocus()

  before.focus()
  const close = screen.getByRole('button', { name: 'Close' })
  act(() => close.focus())
  fireEvent.click(close)
  await settle()
  act(() => field.focus())
  await wait(10000)
  await settle()
  expect(shown()).toEqual([])
  expect(field).toHaveFocus()
})
