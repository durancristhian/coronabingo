import { expect, test, vi } from 'vitest'
import { scrollToTop } from '~/utils/scrollToTop'

test.each([
  [true, 'auto'],
  [false, 'smooth'],
])('with reduced motion %s the scroll is %s', (matches, behavior) => {
  const scroll = vi.fn()
  vi.stubGlobal('scroll', scroll)
  vi.stubGlobal('matchMedia', () => ({ matches }))
  scrollToTop()
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ behavior, top: 0, left: 0 })
})
