import { act, render, screen } from '@testing-library/react'
import React from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import BingoCage from '~/components/BingoCage'
import useBingoCage, { CageResult } from '~/hooks/useBingoCage'
import { Drum } from '~/utils/bingoCage/physics'
import { arrange } from '~/utils/bingoCage/stage'
import dreamIllustrations from '~/utils/dreamIllustrations'
import { Translation } from './fixtures'

const results: CageResult[] = []
let cage: ReturnType<typeof useBingoCage>
let frameDelay = 16
let boxWidth = 300

interface ScreenProps {
  called: number[]
  hideMeaning?: boolean
  large?: boolean
}

function Screen({ called, hideMeaning = false, large = false }: ScreenProps) {
  cage = useBingoCage({
    called,
    dream: !hideMeaning,
    large,
    onResult: result => results.push(result),
  })
  return (
    <BingoCage
      canvasRef={cage.canvasRef}
      failed={cage.failed}
      height={cage.height}
      hideNumbersMeaning={hideMeaning}
      revealed={cage.revealed}
    />
  )
}

const page = (called: number[], hideMeaning = false) => (
  <Translation language="es">
    <Screen called={called} hideMeaning={hideMeaning} />
  </Translation>
)
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))
const shown = () =>
  screen.queryAllByTestId('called-number').map(node => Number(node.textContent))
const canvas = (context: unknown) =>
  vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as never)
const drawing = (overrides = {}) =>
  new Proxy(overrides as Record<string, unknown>, {
    get: (target, key: string) => target[key] || (() => undefined),
    set: () => true,
  })

/** Images created outside the page, by address. */
const trackImages = () => {
  const requested: string[] = []
  vi.stubGlobal(
    'Image',
    class {
      set src(value: string) {
        requested.push(value)
      }
    },
  )
  return requested
}

beforeEach(() => {
  results.length = 0
  frameDelay = 16
  boxWidth = 300
  vi.useFakeTimers()
  canvas(drawing())
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
    () => boxWidth,
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined
      disconnect = () => undefined
    },
  )
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) =>
    window.setTimeout(() => run(performance.now()), frameDelay),
  )
  vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id))
})

test('a called number stays hidden until its ball arrives', async () => {
  const view = render(page([7]))
  expect(shown()).toEqual([7])
  expect(screen.getByRole('status').textContent).toBe('')

  view.rerender(page([50, 7]))
  await wait(1000)
  expect(shown()).toEqual([7])
  expect(cage.busy).toBe(true)
  await wait(1200)
  expect(shown()).toEqual([50, 7])
  expect(cage.busy).toBe(false)
  expect(screen.getByRole('status').textContent).toBe('Salió el 50, El pan.')
  expect(results).toEqual(['animated'])

  await wait(3000)
  expect(vi.getTimerCount(), 'The loop sleeps when nothing moves').toBe(0)
})

test('the illustration downloads while its ball travels, off the page', async () => {
  const requested = trackImages()
  const view = render(page([8, 7]))
  expect(requested).toEqual([])

  view.rerender(page([4, 3, 8, 7]))
  expect(requested, 'Only the newest').toEqual([dreamIllustrations[4]])
  await wait(1000)
  view.rerender(page([4, 3, 8, 7]))
  expect(document.documentElement.innerHTML).not.toContain(
    dreamIllustrations[4],
  )
  await wait(1200)
  expect(view.container.querySelector('img')?.getAttribute('src')).toBe(
    dreamIllustrations[4],
  )
  view.rerender(page([8, 7]))
  expect(requested, 'Once per number').toHaveLength(1)
})

test('no illustration downloads early when nothing hides the wait or meanings are hidden', async () => {
  const requested = trackImages()
  const hidden = render(page([7], true))
  hidden.rerender(page([50, 7], true))
  await wait(2200)
  expect(shown()).toEqual([50, 7])
  hidden.unmount()

  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const still = render(page([7]))
  still.rerender(page([50, 7]))
  still.unmount()

  canvas(null)
  render(page([7])).rerender(page([50, 7]))
  expect(requested).toEqual([])
})

test('other room updates do not restart a ball on its way', async () => {
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  for (let i = 0; i < 11; i++) {
    await wait(200)
    view.rerender(page([50, 7]))
  }
  expect(shown()).toEqual([50, 7])
})

test('several numbers at once animate only the newest', async () => {
  const view = render(page([7]))
  view.rerender(page([4, 3, 2, 7]))
  expect(shown()).toEqual([3, 2, 7])
  await wait(2200)
  expect(shown()).toEqual([4, 3, 2, 7])
})

test('a correction applies at once, even with a ball on its way', async () => {
  const view = render(page([8, 7]))
  view.rerender(page([9, 8, 7]))
  await wait(500)
  view.rerender(page([8, 7]))
  expect(shown()).toEqual([8, 7])
  expect(screen.getByRole('status').textContent).toBe('')
  view.rerender(page([8]))
  expect(screen.getByRole('status').textContent).toBe(
    'Se corrigieron los números. El último es el 8.',
  )
  expect(shown()).toEqual([8])
  await wait(5000)
  expect(shown()).toEqual([8])
  expect(cage.failed).toBe(false)
})

test('one draw at a time, from the tap until its number is visible', async () => {
  const view = render(page([7]))
  const request = () => {
    let accepted = false
    act(() => {
      accepted = cage.request()
    })
    return accepted
  }
  expect(request()).toBe(true)
  expect(request()).toBe(false)
  act(() => cage.release())
  expect(request()).toBe(true)
  view.rerender(page([50, 7]))
  await wait(1000)
  expect(request()).toBe(false)
  await wait(1200)
  expect(request()).toBe(true)
  // The room ignored it: the host must be able to try again.
  await wait(10000)
  expect(cage.busy).toBe(false)
})

test('reduced motion shows the number without animating', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  expect(shown()).toEqual([50, 7])
  expect(results).toEqual(['reduced_motion'])
})

test('hiding the tab reveals the ball that was on its way', async () => {
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  await wait(500)
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(shown()).toEqual([50, 7])
})

test('without canvas the plain numbers keep the game going', () => {
  canvas(null)
  const view = render(page([7]))
  expect(cage.failed).toBe(true)
  expect(results).toEqual([])
  view.rerender(page([50, 7]))
  expect(shown()).toEqual([50, 7])
  view.rerender(page([51, 50, 7]))
  expect(shown()).toEqual([51, 50, 7])
  expect(results).toEqual(['no_canvas'])
})

test('a drawing error after a good draw is reported and loses no number', async () => {
  const context: Record<string, unknown> = {}
  canvas(drawing(context))
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  await wait(2200)
  context.arc = () => {
    throw new Error('Lost canvas')
  }
  view.rerender(page([51, 50, 7]))
  await wait(50)
  expect(shown()).toEqual([51, 50, 7])
  expect(results).toEqual(['animated', 'draw_error'])
})

test('a ball that never arrives gives way to the plain numbers', async () => {
  const view = render(page([7]))
  await wait(3000)
  vi.stubGlobal('requestAnimationFrame', () => 1)
  view.rerender(page([50, 7]))
  await wait(3900)
  expect(shown()).toEqual([7])
  await wait(200)
  expect(shown()).toEqual([50, 7])
  expect(results).toEqual(['stalled'])
})

test('two slow draws in a row remove the cage once the ball arrived', async () => {
  frameDelay = 100
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  await wait(2500)
  expect(cage.failed).toBe(false)
  view.rerender(page([51, 50, 7]))
  await wait(2500)
  expect(shown()).toEqual([51, 50, 7])
  expect(results).toEqual(['animated', 'too_slow'])
})

test('a device that zoomed out is judged as slow too', async () => {
  frameDelay = 100
  vi.stubGlobal('devicePixelRatio', 0.9)
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  await wait(2500)
  view.rerender(page([51, 50, 7]))
  await wait(2500)
  expect(results).toEqual(['animated', 'too_slow'])
})

test('uneven frames lower the resolution before giving up', async () => {
  vi.stubGlobal('devicePixelRatio', 2)
  let turn = 0
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) =>
    window.setTimeout(() => run(performance.now()), turn++ % 2 ? 33 : 83),
  )
  const view = render(page([7]))
  const called = [7]
  for (const number of [50, 51]) {
    called.unshift(number)
    view.rerender(page([...called]))
    await wait(2500)
    expect(results).toEqual(['animated'])
  }
  expect(view.container.querySelector('canvas')?.width).toBe(300)
  called.unshift(52)
  view.rerender(page([...called]))
  await wait(2500)
  expect(results).toEqual(['animated', 'too_slow'])
})

test('zooming in sharpens a cage at rest', async () => {
  const view = render(page([7]))
  await wait(3000)
  vi.stubGlobal('devicePixelRatio', 2)
  window.dispatchEvent(new Event('resize'))
  expect(view.container.querySelector('canvas')?.width).toBe(600)
})

test('a phone at a steady 30 frames per second keeps its sharpness', async () => {
  frameDelay = 33
  vi.stubGlobal('devicePixelRatio', 2)
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  await wait(2500)
  expect(view.container.querySelector('canvas')?.width).toBe(600)
  expect(results).toEqual(['animated'])
})

test('a drawing the browser dropped comes back', async () => {
  const context = { clearRect: vi.fn() }
  canvas(drawing(context))
  const view = render(page([7]))
  await wait(5000)
  const drawn = context.clearRect.mock.calls.length
  view.container
    .querySelector('canvas')
    ?.dispatchEvent(new Event('contextrestored'))
  expect(context.clearRect.mock.calls).toHaveLength(drawn + 1)
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(context.clearRect.mock.calls).toHaveLength(drawn + 2)
})

test('a setup error is a drawing error, not a missing canvas', () => {
  canvas(
    drawing({
      arc: () => {
        throw new Error('Unexpected')
      },
    }),
  )
  const view = render(page([7]))
  view.rerender(page([50, 7]))
  expect(shown()).toEqual([50, 7])
  expect(results).toEqual(['draw_error'])
})

test('the shared-screen cage is large only where it fits', () => {
  const large = (
    <Translation language="es">
      <Screen called={[7]} large />
    </Translation>
  )
  render(large).unmount()
  expect(cage.height).toBe(152)
  boxWidth = 600
  render(large)
  expect(cage.height).toBe(280)
})

test('the drum releases the called ball and keeps the others inside', () => {
  const { scene } = arrange(300, 152, true)
  const drum = new Drum(scene, [])
  const called: number[] = []
  for (let n = 90; n > 0; n -= 1) {
    let arrived = false
    drum.draw(n, () => {
      arrived = true
    })
    for (let i = 0; i < 120 && !arrived; i++) drum.advance(1 / 50)
    called.push(n)
    expect(arrived).toBe(true)
    expect(drum.shown?.n).toBe(n)
    expect(drum.bodies).toHaveLength(90 - called.length)
    expect(drum.bodies.every(ball => Math.hypot(...ball.p) < 1)).toBe(true)
  }
})
