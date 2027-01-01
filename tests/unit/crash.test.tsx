import { captureException } from '@sentry/browser'
import { render, screen } from '@testing-library/react'
import { AppProps } from 'next/app'
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import Router from 'next/router'
import { beforeEach, expect, test, vi } from 'vitest'
import App from '~/pages/_app'
import { routerFixture } from './fixtures'

vi.mock('@sentry/browser', () => ({ captureException: vi.fn(), init: vi.fn() }))
vi.mock('~/public/css/styles.css', () => ({}))
vi.mock('next/font/google', () => ({
  Atkinson_Hyperlegible_Next: () => ({ style: { fontFamily: 'test' } }),
  Bricolage_Grotesque: () => ({ style: { fontFamily: 'test' } }),
}))

const failure = new Error('Synthetic render failure')
const Broken = () => {
  throw failure
}
const Working = () => <p>Working page</p>

const app = (
  Component: AppProps['Component'],
  asPath: string,
  { err, pathname = '/' }: { err?: Error; pathname?: string } = {},
) => {
  // React reads the address from the shared router when a page breaks.
  const router = Object.assign(routerFixture({ asPath, pathname }), {
    isSsr: true,
  })
  Object.assign(Router, { asPath, events: router.events })
  const props = { Component, err, pageProps: {}, router }
  return {
    router,
    view: (
      <RouterContext.Provider value={router}>
        <App {...((props as unknown) as AppProps)} />
      </RouterContext.Provider>
    ),
  }
}

// These failures are on purpose: keep them out of the output.
window.addEventListener('error', event => event.preventDefault())
beforeEach(() => void vi.spyOn(console, 'error').mockReturnValue())

test('a page that breaks says so, and is reported once', () => {
  render(
    app(Broken, '/room/a/b', { pathname: '/room/[roomId]/[playerId]' }).view,
  )

  expect(screen.getByRole('alert')).toHaveTextContent(
    /room, cards and marks are still saved/,
  )
  expect(screen.getByRole('button', { name: 'Reload' })).toBeVisible()
  expect(
    screen.getByRole('link', { name: 'Go to the home page' }),
  ).toHaveAttribute('href', '/en')
  expect(captureException).toHaveBeenCalledTimes(1)
  expect(captureException).toHaveBeenCalledWith(failure, {
    extra: { componentStack: expect.any(String) },
  })
})

test('outside a room it promises nothing about one', () => {
  render(app(Broken, '/').view)

  expect(screen.getByRole('alert')).toHaveTextContent(/Try reloading the page/)
  expect(screen.getByRole('alert')).not.toHaveTextContent(/saved/)
})

test('another address works, and coming back tries again', () => {
  const { rerender } = render(app(Broken, '/room/a/b').view)

  rerender(app(Working, '/room/a').view)
  expect(screen.getByText('Working page')).toBeVisible()

  rerender(app(Working, '/room/a/b').view)
  expect(screen.getByText('Working page')).toBeVisible()
})

test('a page whose code does not start is reported and not loaded again', () => {
  const { router, view } = app(Working, '/', { err: failure })
  render(view)

  expect(captureException).toHaveBeenCalledTimes(1)
  expect(captureException).toHaveBeenCalledWith(failure)
  expect(router.isSsr).toBe(false)
})
