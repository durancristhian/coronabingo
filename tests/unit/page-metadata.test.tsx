import { render } from '@testing-library/react'
import { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'

import PageMetadata from '~/components/PageMetadata'

const router = vi.hoisted(() => ({ pathname: '/' }))

vi.mock('next/router', () => ({ useRouter: () => router }))
vi.mock('next/head', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}))

const roomRoutes = [
  '/room/[roomId]',
  '/room/[roomId]/admin',
  '/room/[roomId]/[playerId]',
]

const preconnects = (pathname: string) => {
  router.pathname = pathname
  const { container } = render(<PageMetadata />)
  return container.querySelectorAll('link[rel="preconnect"]')
}

test.each(roomRoutes)('%s connects early to Firestore', pathname => {
  const links = preconnects(pathname)

  expect(links).toHaveLength(1)
  expect(links[0]).toHaveAttribute('href', 'https://firestore.googleapis.com')
  // Firestore's credentialed requests cannot reuse an anonymous connection.
  expect(links[0]).not.toHaveAttribute('crossorigin')
})

test('the home page does not connect to Firestore', () => {
  expect(preconnects('/')).toHaveLength(0)
})
