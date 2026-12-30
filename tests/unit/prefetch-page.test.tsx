import { render, waitFor } from '@testing-library/react'
import React from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'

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

describe('without link prefetch', () => {
  const scripts = () =>
    Array.from(document.querySelectorAll('script')).map(script =>
      script.getAttribute('src'),
    )

  beforeEach(() => {
    supportsPrefetch(false)
    return () => {
      delete window.__BUILD_MANIFEST
      document.querySelectorAll('script').forEach(script => script.remove())
    }
  })

  test('adds the missing scripts of the screen, and removes a failed one', async () => {
    window.__BUILD_MANIFEST = {
      '/room/[roomId]': ['a.js', 'b.js', 'pages/room/[roomId]-1.js', 'c.css'],
    }
    const present = document.createElement('script')
    present.setAttribute('src', '/_next/a.js')
    document.body.append(present)
    const PrefetchPage = await loadPrefetchPage()

    render(<PrefetchPage route="/room/[roomId]" />)

    const page = '/_next/pages/room/%5BroomId%5D-1.js'
    await waitFor(() =>
      expect(scripts()).toEqual(['/_next/a.js', '/_next/b.js', page]),
    )
    expect(router.prefetch).not.toHaveBeenCalled()

    document
      .querySelector('script[src="/_next/b.js"]')
      ?.dispatchEvent(new Event('error'))
    expect(scripts()).toEqual(['/_next/a.js', page])
  })

  test('does nothing when Next.js does not list the scripts', async () => {
    const PrefetchPage = await loadPrefetchPage()

    render(<PrefetchPage route="/room/[roomId]" />)
    await new Promise(resolve => setTimeout(resolve, 10))

    expect(scripts()).toEqual([])
    expect(router.prefetch).not.toHaveBeenCalled()
  })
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
