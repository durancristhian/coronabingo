import * as Sentry from '@sentry/browser'
import { useEffect, useRef, useState } from 'react'
import { AnalyticsCageFailure } from '~/interfaces/analytics/Events'
import { Drum } from '~/utils/bingoCage/physics'
import { createRenderer } from '~/utils/bingoCage/renderer'
import { arrange } from '~/utils/bingoCage/stage'

export type CageResult = 'animated' | 'reduced_motion' | AnalyticsCageFailure

/** Seconds per frame from which the cage is no improvement. */
const SLOW_FRAME = 1 / 20
/** A ball that has not arrived by then never will. */
const STALLED_AFTER = 4000
/** A draw the room ignored, such as one from a restarted game. */
const IGNORED_AFTER = 10000

interface Options {
  /** Numbers called in the room, newest first. */
  called: number[]
  /** Leaves room for the dream illustration next to the ball. */
  dream: boolean
  height: number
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
  const { called, dream, height } = options
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [revealed, setRevealed] = useState(called)
  const [failure, setFailure] = useState<AnalyticsCageFailure | null>(null)
  const [waiting, setWaiting] = useState(false)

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
    let alive = true
    let frame = 0
    let last = 0
    let late = 0
    let slowDraws = 0
    let draw = { frames: 0, time: 0 }
    let ratio = window.devicePixelRatio || 1

    try {
      const measure = () =>
        arrange(box.clientWidth, latest.current.height, latest.current.dream)
      const renderer = createRenderer(
        canvas,
        getComputedStyle(document.body).fontFamily,
      )
      const drum = new Drum(measure().scene, revealedRef.current)
      drumRef.current = drum

      const loop = (now: number) => {
        frame = 0
        if (!alive) return
        const elapsed = last ? (now - last) / 1000 : 1 / 60
        last = now
        // A slow device first gets fewer pixels.
        late = elapsed > 0.03 ? late + 1 : Math.max(0, late - 1)
        if (late > 6 && ratio > 1) {
          ratio = 1
          late = 0
          resize.current()
        }
        const moving = drum.phase !== 'idle'
        if (moving) {
          draw.frames++
          draw.time += elapsed
        }
        try {
          drum.advance(elapsed)
          renderer.render(drum)
        } catch (error) {
          Sentry.captureException(error)
          fail('draw_error')
          return
        }
        // Judge whole draws once the ball has arrived: one hiccup never removes
        // the cage, and the cage never vanishes mid-draw.
        if (moving && drum.phase === 'idle') {
          const slow = ratio === 1 && draw.time / draw.frames > SLOW_FRAME
          slowDraws = slow ? slowDraws + 1 : 0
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
        if (!alive || !box.clientWidth) return
        const { lens, scene } = measure()
        drum.setScene(scene)
        renderer.resize(box.clientWidth, latest.current.height, ratio, lens)
        wake.current()
      }
      resize.current()
      const observer = new ResizeObserver(() => resize.current())
      observer.observe(box)
      // Redraw the numbers once the web font replaces the fallback one.
      void document.fonts?.ready.then(() => resize.current())

      return () => {
        alive = false
        cancelAnimationFrame(frame)
        observer.disconnect()
        drumRef.current = null
      }
    } catch {
      fail('no_canvas')
      return
    }
  }, [failure])

  useEffect(() => resize.current(), [height, dream])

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
