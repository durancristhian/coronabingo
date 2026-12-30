import * as Sentry from '@sentry/browser'
import { useEffect, useRef, useState } from 'react'
import { AnalyticsCageFailure } from '~/interfaces/analytics/Events'
import { Drum } from '~/utils/bingoCage/physics'
import { createRenderer } from '~/utils/bingoCage/renderer'
import { arrange, getCageHeight } from '~/utils/bingoCage/stage'
import dreamIllustrations from '~/utils/dreamIllustrations'

export type CageResult = 'animated' | 'reduced_motion' | AnalyticsCageFailure

/** Seconds per frame from which the cage is no improvement. */
const SLOW_FRAME = 1 / 20
/** Above a steady 30 per second, the pace of phones saving battery. */
const LATE_FRAME = 0.04
/** A ball that has not arrived by then never will. */
const STALLED_AFTER = 4000
/** A draw the room ignored, such as one from a restarted game. */
const IGNORED_AFTER = 10000

interface Options {
  /** Numbers called in the room, newest first. */
  called: number[]
  /** Leaves room for the dream illustration next to the ball. */
  dream: boolean
  /** For a host sharing the screen, when there is room for it. */
  large: boolean
  onResult: (result: CageResult) => void
}

const same = (a: number[], b: number[]) =>
  a.length === b.length && a.every((n, i) => n === b[i])

const prefersReducedMotion = () =>
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/**
 * The room says which numbers were called; this decides which ones the screen
 * may already show. Read `revealed`, never `called`, or the screen gives the
 * number away before its ball arrives.
 */
export default function useBingoCage(options: Options) {
  const { called, dream, large } = options
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [revealed, setRevealed] = useState(called)
  const [failure, setFailure] = useState<AnalyticsCageFailure | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [height, setHeight] = useState(() => getCageHeight(0, large))

  // Read from animation frames and timers, which outlive a render.
  const latest = useRef(options)
  latest.current = options
  const revealedRef = useRef(called)
  const failureRef = useRef<AnalyticsCageFailure | null>(null)
  const handled = useRef(called)
  const requested = useRef(false)
  const reported = useRef(false)
  const drumRef = useRef<Drum | null>(null)
  const wake = useRef(() => undefined as void)
  const resize = useRef(() => undefined as void)
  const stalled = useRef(0)
  const ignored = useRef(0)

  const unlock = () => {
    requested.current = false
    setWaiting(false)
    window.clearTimeout(ignored.current)
  }
  const release = () => {
    unlock()
    drumRef.current?.cancelSpin()
    wake.current()
  }
  const show = (numbers: number[]) => {
    revealedRef.current = numbers
    setRevealed(numbers)
    if (same(numbers, latest.current.called)) {
      window.clearTimeout(stalled.current)
      unlock()
    }
  }
  const jump = () => {
    drumRef.current?.snap(latest.current.called, prefersReducedMotion())
    show(latest.current.called)
    wake.current()
  }
  /** Once per screen, with its first number; again only if it fails later. */
  const report = (result: CageResult) => {
    if (reported.current && !failureRef.current) return
    reported.current = true
    latest.current.onResult(result)
  }
  /** Every failure ends in the plain numbers, never in a hidden one. */
  const fail = (reason: AnalyticsCageFailure) => {
    const inUse =
      reported.current || !same(revealedRef.current, latest.current.called)
    failureRef.current = reason
    setFailure(reason)
    show(latest.current.called)
    if (inUse) report(reason)
  }

  // The loop only runs while something moves.
  useEffect(() => {
    const canvas = canvasRef.current
    const box = canvas?.parentElement
    if (!canvas || !box || failure) return
    let context: CanvasRenderingContext2D | null = null
    try {
      context = canvas.getContext('2d')
    } catch {
      // Some privacy extensions throw instead of returning nothing.
    }
    if (!context) {
      fail('no_canvas')
      return
    }
    const crash = (error: unknown) => {
      Sentry.captureException(error)
      fail('draw_error')
    }
    let alive = true
    let frame = 0
    let last = 0
    let late = 0
    let slowDraws = 0
    let draw = { frames: 0, time: 0 }
    let width = 0
    let ratio = 1
    let maxRatio = 2
    // Read every time: zooming or changing screens moves it.
    const wantedRatio = () => Math.min(window.devicePixelRatio || 1, maxRatio)
    let observer: ResizeObserver | null = null
    let sharpen = () => undefined as void

    try {
      const measure = () => {
        const { dream: withDream, large: asLarge } = latest.current
        width = box.clientWidth
        const cageHeight = getCageHeight(width, asLarge)
        setHeight(cageHeight)
        return { cageHeight, ...arrange(width, cageHeight, withDream) }
      }
      const { fontFamily } = getComputedStyle(document.body)
      const renderer = createRenderer(canvas, context, fontFamily)
      const drum = new Drum(measure().scene, revealedRef.current)
      drumRef.current = drum

      const loop = (now: number) => {
        frame = 0
        if (!alive) return
        const elapsed = last ? (now - last) / 1000 : 1 / 60
        last = now
        // A slow device first gets fewer pixels.
        late = elapsed > LATE_FRAME ? late + 1 : Math.max(0, late - 1)
        if (late > 6) maxRatio = 1
        const moving = drum.phase !== 'idle'
        if (moving) {
          draw.frames++
          draw.time += elapsed
        }
        sharpen()
        if (failureRef.current) return
        try {
          drum.advance(elapsed)
          renderer.render(drum)
        } catch (error) {
          crash(error)
          return
        }
        // Judge whole draws once the ball has arrived: one hiccup never removes
        // the cage, and the cage never vanishes mid-draw.
        if (moving && drum.phase === 'idle') {
          const slow = draw.time / draw.frames > SLOW_FRAME
          slowDraws = slow && ratio <= 1 ? slowDraws + 1 : 0
          if (slow) maxRatio = 1
          draw = { frames: 0, time: 0 }
          if (slowDraws === 2) {
            fail('too_slow')
            return
          }
        }
        if (drum.idle) last = 0
        else wake.current()
      }
      wake.current = () => {
        if (!frame && alive) frame = requestAnimationFrame(loop)
      }
      resize.current = () => {
        if (!alive || failureRef.current || !box.clientWidth) return
        try {
          const { cageHeight, lens, scene } = measure()
          ratio = wantedRatio()
          drum.setScene(scene)
          renderer.resize(width, cageHeight, ratio, lens)
          // Resizing clears the canvas: draw now or it blinks.
          renderer.render(drum)
        } catch (error) {
          crash(error)
        }
      }
      resize.current()
      wake.current()
      sharpen = () => {
        if (ratio !== wantedRatio()) resize.current()
      }
      observer = new ResizeObserver(() => {
        if (box.clientWidth !== width) resize.current()
      })
      observer.observe(box)
      window.addEventListener('resize', sharpen)
      // Redraw the numbers once the web font replaces the fallback one.
      void document.fonts?.ready.then(() => resize.current())
    } catch (error) {
      crash(error)
    }
    // A device short of memory may drop the drawing while nothing moves.
    const restore = () => resize.current()
    canvas.addEventListener('contextrestored', restore)

    return () => {
      alive = false
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', sharpen)
      canvas.removeEventListener('contextrestored', restore)
      drumRef.current = null
    }
  }, [failure])

  useEffect(() => resize.current(), [large, dream])

  useEffect(() => {
    // Any room update brings a new array; only its numbers matter.
    if (same(called, handled.current)) return
    handled.current = called
    const drum = drumRef.current
    const shown = revealedRef.current
    const added = called.some(n => !shown.includes(n))
    const removed = shown.some(n => !called.includes(n))
    const still = prefersReducedMotion() || failureRef.current
    if (removed || !added || document.hidden || still || !drum) {
      jump()
      if (added && !removed && !document.hidden && !reported.current) {
        report(failureRef.current || 'reduced_motion')
      }
      return
    }

    // Several at once: only the newest is animated, the rest just appear.
    const before = called.slice(1)
    if (!same(before, shown) || drum.phase !== 'idle') {
      drum.snap(before)
      show(before)
    }
    // The ball's trip hides the download. Kept off the page: it names the number.
    if (dream) new Image().src = dreamIllustrations[called[0]]
    drum.draw(called[0], () => {
      show(called)
      report('animated')
    })
    window.clearTimeout(stalled.current)
    stalled.current = window.setTimeout(() => fail('stalled'), STALLED_AFTER)
    wake.current()
  }, [called])

  useEffect(() => {
    // Hidden tabs stop frames: catch up instead of leaving a ball in the air.
    const catchUp = () => {
      if (!same(revealedRef.current, latest.current.called)) jump()
      if (!document.hidden) resize.current()
    }
    document.addEventListener('visibilitychange', catchUp)

    return () => {
      document.removeEventListener('visibilitychange', catchUp)
      window.clearTimeout(stalled.current)
      window.clearTimeout(ignored.current)
    }
  }, [])

  return {
    /** A number is on its way: another draw has to wait. */
    busy: waiting || !same(called, revealed),
    canvasRef,
    failed: failure !== null,
    height,
    /** Lets the next draw start when the requested one could not be saved. */
    release,
    /** Starts the mix, which hides the network wait. False if already busy. */
    request: () => {
      if (
        requested.current ||
        !same(revealedRef.current, latest.current.called)
      ) {
        return false
      }
      requested.current = true
      setWaiting(true)
      ignored.current = window.setTimeout(release, IGNORED_AFTER)
      if (!failureRef.current && !prefersReducedMotion()) {
        drumRef.current?.spin()
        wake.current()
      }
      return true
    },
    revealed,
  }
}
