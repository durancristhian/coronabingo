import { render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import Pelotita from '~/components/Pelotita'

const original = Element.prototype.animate

afterEach(() => {
  Element.prototype.animate = original
})

test.each([
  [false, 1],
  [true, 0],
])('with reduced motion %s the ball rolls %i times', (matches, times) => {
  vi.stubGlobal('matchMedia', () => ({ matches }))
  const animate = vi.fn(() => ({ cancel: vi.fn() }))
  Element.prototype.animate = (animate as unknown) as typeof original

  render(<Pelotita index={0} number={25} />)

  expect(animate).toHaveBeenCalledTimes(times)
})
