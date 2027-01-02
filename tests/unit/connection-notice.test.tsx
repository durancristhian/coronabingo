import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import ConnectionNotice from '~/components/ConnectionNotice'
import Toasts from '~/components/Toasts'
import { RoomContext } from '~/contexts/Room'
import { REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { database } from './database'
import { Translation } from './fixtures'

const view = (outdated: boolean, language: 'en' | 'es' = 'en') => (
  <Translation language={language}>
    <RoomContext.Provider
      value={{
        outdated,
        saving: false,
        state: { type: REMOTE_DATA.LOADING },
        updateRoom: async () => undefined,
      }}
    >
      <ConnectionNotice />
    </RoomContext.Provider>
    <Toasts />
  </Translation>
)
const advance = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds))
const wait = async (seconds: number) => {
  await advance(seconds * 1000)
  // The library shows and removes a toast a moment after it is told to.
  await advance(300)
}
const setHidden = (hidden: boolean) =>
  act(async () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
    document.dispatchEvent(new Event('visibilitychange'))
  })
const notice = () => screen.queryByRole('listitem')?.textContent || ''

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('only a lasting cut is announced, until the room is up to date again', async () => {
  const { rerender } = render(view(false))
  rerender(view(true))
  await wait(4)
  rerender(view(false))
  await wait(4)
  expect(notice()).toBe('')

  rerender(view(true))
  await wait(4)
  expect(notice()).toBe('')
  await wait(1)
  expect(notice()).toBe('No connection. Some called numbers may be missing.')
  rerender(view(false))
  await wait(1)
  expect(notice()).toBe('')
})

test('closing it lasts until the next cut', async () => {
  const { rerender } = render(view(true))
  await wait(5)
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  await wait(60)
  expect(notice()).toBe('')
  rerender(view(false))
  rerender(view(true))
  await wait(5)
  expect(notice()).not.toBe('')
})

test('another language translates the same notice, and does not bring a closed one back', async () => {
  const { rerender } = render(view(true))
  await wait(5)
  rerender(view(true, 'es'))
  await wait(1)
  // Only one: getByRole fails with more.
  expect(screen.getByRole('listitem')).toHaveTextContent(
    'Sin conexión. Puede que falten números que ya salieron.',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
  await wait(1)
  rerender(view(true))
  await wait(1)
  expect(notice()).toBe('')
})

test('time in another app does not count as a cut', async () => {
  const { rerender } = render(view(false))
  await setHidden(true)
  rerender(view(true))
  await wait(60)
  await setHidden(false)
  // Firestore may wait a minute to try again: coming back does not.
  await wait(1)
  expect(database.reconnect).toHaveBeenCalledTimes(1)
  expect(notice()).toBe('')
  rerender(view(false))
  await wait(10)
  expect(notice()).toBe('')
})

test('nothing is checked while the page is hidden', async () => {
  render(view(false))
  await wait(0)
  await setHidden(true)
  database.isServerReachable.mockClear()
  await wait(120)
  expect(database.isServerReachable).not.toHaveBeenCalled()
})

test('a check that disagrees with Firestore makes it connect again, and shows nothing by itself', async () => {
  const { rerender } = render(view(false))
  await wait(20)
  expect(database.reconnect).not.toHaveBeenCalled()

  database.isServerReachable.mockResolvedValue(false)
  await wait(20)
  expect(database.reconnect).toHaveBeenCalledTimes(1)
  await wait(10)
  expect(notice()).toBe('')

  // Once Firestore knows, it retries at its own pace until there is an answer.
  rerender(view(true))
  await wait(40)
  expect(database.reconnect).toHaveBeenCalledTimes(1)
  database.isServerReachable.mockResolvedValue(true)
  await wait(20)
  expect(database.reconnect).toHaveBeenCalledTimes(2)
  // If only Firestore keeps failing, its growing waits are left alone.
  await wait(120)
  expect(database.reconnect).toHaveBeenCalledTimes(2)
})

test('a check that never worked is ignored', async () => {
  database.isServerReachable.mockResolvedValue(false)
  render(view(false))
  await wait(60)
  expect(database.reconnect).not.toHaveBeenCalled()
})
