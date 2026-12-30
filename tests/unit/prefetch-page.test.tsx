import { render } from '@testing-library/react'
import React from 'react'
import { beforeEach, expect, test, vi } from 'vitest'

const router = vi.hoisted(() => ({ prefetch: vi.fn() }))

vi.mock('next/router', () => ({ default: router }))

const supportsPrefetch = (supported: boolean) =>
  vi
    .spyOn(window.DOMTokenList.prototype, 'supports')
    .mockImplementation(token => supported && token === 'prefetch')

// The requested screens are remembered for as long as the page stays open.
const loadPrefetchPage = async () => {
  vi.resetModules()
  return (await import('~/components/PrefetchPage')).default
}

beforeEach(() => {
  router.prefetch.mockReset().mockResolvedValue(undefined)
  return () => vi.restoreAllMocks()
})

test('asks for a screen once, also after updates and visits', async () => {
  supportsPrefetch(true)
  const PrefetchPage = await loadPrefetchPage()

  const view = render(<PrefetchPage route="/room/[roomId]" />)
  view.rerender(<PrefetchPage route="/room/[roomId]" />)
  view.unmount()
  render(<PrefetchPage route="/room/[roomId]" />)

  expect(router.prefetch.mock.calls).toEqual([['/room/[roomId]']])
})

test('does not ask when the browser cannot store the code', async () => {
  supportsPrefetch(false)
  const PrefetchPage = await loadPrefetchPage()

  render(<PrefetchPage route="/room/[roomId]" />)

  expect(router.prefetch).not.toHaveBeenCalled()
})

test('a failure is not reported', async () => {
  supportsPrefetch(true)
  const rejected = vi.fn()
  process.on('unhandledRejection', rejected)
  router.prefetch.mockRejectedValue(new Error('offline'))
  const PrefetchPage = await loadPrefetchPage()

  render(<PrefetchPage route="/room/[roomId]" />)
  await new Promise(resolve => setTimeout(resolve, 10))
  process.off('unhandledRejection', rejected)

  expect(router.prefetch).toHaveBeenCalledTimes(1)
  expect(rejected).not.toHaveBeenCalled()
})
