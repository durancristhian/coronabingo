// Physics and timeline of the bingo cage; see "Bingo cage" in
// docs/development.md. World units: the cage has radius 1 and +z looks at the
// viewer. The camera pitch is applied when projecting.
import {
  cross,
  len,
  lerp,
  mul,
  nlerp,
  norm,
  qaxis,
  qmul,
  qnorm,
  Quat,
  sub,
  V3,
} from './vectors'

export const BALL = 0.15
export const CAMERA = 7
export const PITCH = 0.24
export const YAW = 0.62
/** Cage axis: its left end is the nearer one, where the crank is. */
export const AXIS: V3 = [-Math.cos(YAW), 0, Math.sin(YAW)]

const ALL = Array.from({ length: 90 }, (_, i) => i + 1)
const EXIT: V3 = [0, -(1 - BALL), 0]
const GRAVITY = 26
const SPIN = 5.2
const FALL = 0.2
const ROLL = 0.72
/** Shortest mix, from the tap and from the moment the number is known. */
const MIX_FROM_TAP = 0.85
const MIX_FROM_NUMBER = 0.45
const SETTLE = 0.34

export const FLOOR = -1.5
const FACING: Quat = qaxis([1, 0, 0], -PITCH)

export interface Body {
  n: number
  p: V3
  v: V3
  q: Quat
  /** Last solver position; only used inside a step. */
  o: V3
}
export interface Loose {
  n: number
  p: V3
  q: Quat
  /** Growth over the size inside the cage. */
  g: number
}

interface Sample {
  p: V3
  q: Quat
  g: number
  s: number
}

function bezier(points: V3[], t: number): V3 {
  let list = points
  while (list.length > 1) {
    list = list.slice(1).map((p, i) => lerp(list[i], p, t))
  }
  return list[0]
}

/**
 * Rolls without slipping, integrated backwards from a front-facing number, so
 * the ball always ends readable. It grows on its way to the viewer.
 */
function rollingPath(points: V3[], from: number, near: number): Sample[] {
  const steps = 60
  const samples: Sample[] = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const g = from + (near - from) * t
    const p = bezier(points, t)
    return { p: [p[0], FLOOR + BALL * g, p[2]] as V3, q: FACING, g, s: 0 }
  })
  const raw = samples.map(sample => sample.p)
  for (let i = 1; i <= steps; i++) {
    samples[i].s = samples[i - 1].s + len(sub(raw[i], raw[i - 1]))
  }
  for (let i = steps - 1; i >= 0; i--) {
    const d = sub(raw[i + 1], raw[i])
    const axis = norm(cross([0, 1, 0], d))
    samples[i].q = qnorm(
      qmul(qaxis(axis, -len(d) / (BALL * samples[i].g)), samples[i + 1].q),
    )
  }
  return samples
}

function sampleAt(path: Sample[], s: number): Loose {
  let i = 1
  while (i < path.length - 1 && path[i].s < s) i++
  const a = path[i - 1]
  const b = path[i]
  const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)))
  return {
    n: 0,
    p: lerp(a.p, b.p, t),
    q: nlerp(a.q, b.q, t),
    g: a.g + (b.g - a.g) * t,
  }
}

export interface Scene {
  rest: V3
  near: number
  /** How far the previous ball rolls before it is gone. */
  exit: number
  path: Sample[]
}

export function createScene(x: number, near: number, exit: number): Scene {
  const rest: V3 = [x, FLOOR + BALL * near, 0.8]
  const path = rollingPath(
    [[0, 0, 0], [0.02, 0, 0.55], [x * 0.36, 0, 0.82], rest],
    1,
    near,
  )
  return { rest, near, exit, path }
}

function randomQuat(): Quat {
  return qnorm([
    Math.random() - 0.5,
    Math.random() - 0.5,
    Math.random() - 0.5,
    Math.random() - 0.5,
  ])
}

function shuffle(list: number[]) {
  return list
    .map(n => ({ n, k: Math.random() }))
    .sort((a, b) => a.k - b.k)
    .map(x => x.n)
}

/** Hexagonal layers inside the sphere, from the bottom up. */
function packedSlots(): V3[] {
  const d = BALL * 2.02
  const slots: V3[] = []
  for (let layer = 0; slots.length < 90 && layer < 12; layer++) {
    const y = -(1 - BALL) + layer * d * 0.82
    const shift = layer % 2 ? d / 2 : 0
    const row: V3[] = []
    for (let i = -7; i <= 7; i++) {
      for (let j = -7; j <= 7; j++) {
        const x = i * d + (j % 2 ? d / 2 : 0) + shift
        const z = j * d * 0.87 + shift * 0.58
        if (Math.hypot(x, y, z) < 1 - BALL + 0.03) row.push([x, y, z])
      }
    }
    row.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]))
    slots.push(...row)
  }
  while (slots.length < 90)
    slots.push([Math.random() * 0.2, 0.5, Math.random() * 0.2])
  return slots
}

export type Phase = 'idle' | 'mixing' | 'rolling'

export class Drum {
  scene: Scene
  bodies: Body[] = []
  shown: Loose | null = null
  leaving: (Loose & { v: number }) | null = null
  incoming: Loose | null = null
  angle = 0
  phase: Phase = 'idle'

  private spinning = false
  private omega = 0
  private spun = 0
  private target: number | null = null
  private steer = 0
  private clock = 0
  private from: Loose | null = null
  private bounce = -1
  private restless = 1
  private onReveal: (() => void) | null = null

  constructor(scene: Scene, called: number[]) {
    this.scene = scene
    this.snap(called, true)
  }

  setScene(scene: Scene) {
    this.scene = scene
    if (this.shown) {
      this.shown = { ...this.shown, p: scene.rest, g: scene.near }
    }
  }

  get idle() {
    return (
      this.phase === 'idle' &&
      !this.spinning &&
      Math.abs(this.omega) < 0.01 &&
      this.restless <= 0 &&
      !this.leaving &&
      this.bounce < 0
    )
  }

  /**
   * Jumps to a state: first load, corrections, catching up. `settled` also
   * skips the balls falling into place, for people who avoid motion.
   */
  snap(called: number[], settled = false) {
    const out = new Set(called)
    const inside = new Set(this.bodies.map(b => b.n))
    const first = !this.bodies.length
    this.bodies = this.bodies.filter(b => !out.has(b.n))
    const missing = ALL.filter(n => !out.has(n) && !inside.has(n))
    // Fill from the bottom so a loaded game starts almost settled.
    const slots = first ? packedSlots() : []
    const order = first ? shuffle(missing) : missing
    order.forEach((n, i) => {
      const p: V3 = first
        ? slots[i]
        : [
            Math.random() * 0.3 - 0.15,
            0.45 + (i % 4) * 0.08,
            Math.random() * 0.3 - 0.15,
          ]
      this.bodies.push({ n, p, o: p, v: [0, 0, 0], q: randomQuat() })
    })
    const [last] = called
    this.shown =
      last === undefined
        ? null
        : { n: last, p: this.scene.rest, q: FACING, g: this.scene.near }
    this.phase = 'idle'
    this.target = null
    this.incoming = null
    this.leaving = null
    this.onReveal = null
    this.spinning = false
    this.steer = 0
    this.bounce = -1
    this.omega = settled ? 0 : this.omega
    this.restless = 1.4
    if (settled) while (this.restless > 0) this.step(1 / 60)
  }

  /** Starts mixing before the number is known, which hides the network wait. */
  spin() {
    if (this.spinning) return
    this.spinning = true
    this.spun = 0
  }

  cancelSpin() {
    if (this.target === null) this.spinning = false
    this.restless = 1.4
  }

  draw(n: number, onReveal: () => void) {
    this.onReveal = onReveal
    this.target = n
    this.clock = 0
    this.steer = 0
    this.phase = 'mixing'
    this.spin()
  }

  /** Keeps the cage spinning a minimum time, then releases the drawn ball. */
  advance(elapsed: number) {
    const dt = Math.min(elapsed, 1)
    if (this.spinning) this.spun += dt
    if (this.phase === 'mixing') {
      this.clock += dt
      this.steer = Math.min(1, this.clock / 0.4)
      if (this.spun > MIX_FROM_TAP && this.clock > MIX_FROM_NUMBER) {
        this.release()
      }
    } else if (this.phase === 'rolling') {
      this.clock += dt
      this.roll()
    }
    if (this.bounce >= 0) {
      this.bounce += dt
      const { path, rest } = this.scene
      if (this.bounce > SETTLE) {
        this.bounce = -1
        if (this.shown)
          this.shown = {
            n: this.shown.n,
            p: rest,
            q: FACING,
            g: this.scene.near,
          }
      } else if (this.shown) {
        const total = path[path.length - 1].s
        const k = this.bounce / SETTLE
        const back = Math.sin(k * Math.PI) * (1 - k) * 0.09
        this.shown = { ...sampleAt(path, total - back), n: this.shown.n }
      }
    }
    if (this.leaving) {
      const dx = this.leaving.v * dt
      const gone =
        (this.leaving.p[0] + dx - this.scene.rest[0]) / this.scene.exit
      const g = this.scene.near * Math.max(0.05, 1 - gone * gone)
      this.leaving.g = g
      this.leaving.p = [
        this.leaving.p[0] + dx,
        FLOOR + BALL * g,
        this.leaving.p[2],
      ]
      this.leaving.q = qnorm(
        qmul(qaxis([0, 0, 1], -dx / (BALL * this.scene.near)), this.leaving.q),
      )
      if (this.leaving.p[0] > this.scene.rest[0] + this.scene.exit)
        this.leaving = null
    }
    let left = Math.min(elapsed, 0.05)
    while (left > 0.001) {
      const h = Math.min(left, 1 / 60)
      this.step(h)
      left -= h
    }
  }

  private release() {
    const index = this.bodies.findIndex(b => b.n === this.target)
    const body = this.bodies[index]
    if (index >= 0) this.bodies.splice(index, 1)
    this.from = body
      ? { n: body.n, p: body.p, q: body.q, g: 1 }
      : { n: this.target as number, p: EXIT, q: FACING, g: 1 }
    this.incoming = this.from
    this.phase = 'rolling'
    this.clock = 0
    this.spinning = false
    this.restless = 1.6
  }

  private roll() {
    const { path } = this.scene
    const n = this.target as number
    if (this.clock < FALL && this.from) {
      const t = this.clock / FALL
      const p = lerp(this.from.p, path[0].p, t)
      p[1] = this.from.p[1] + (path[0].p[1] - this.from.p[1]) * t * t
      this.incoming = { n, p, q: nlerp(this.from.q, path[0].q, t), g: 1 }
      return
    }
    const u = Math.min(1, (this.clock - FALL) / ROLL)
    const total = path[path.length - 1].s
    this.incoming = { ...sampleAt(path, total * Math.pow(u, 1.25)), n }
    // Contact: the new ball pushes the previous one out of the way.
    const gap = len(sub(this.scene.rest, this.incoming.p))
    if (this.shown && gap < BALL * (this.incoming.g + this.scene.near)) {
      this.leaving = { ...this.shown, v: 3 }
      this.shown = null
    }
    if (u < 1) return
    this.shown = this.incoming
    this.incoming = null
    this.target = null
    this.phase = 'idle'
    this.bounce = 0
    const reveal = this.onReveal
    this.onReveal = null
    if (reveal) reveal()
  }

  /** Position-based solver: gravity, cage wall with friction, ball contacts. */
  private step(dt: number) {
    const goal = this.spinning ? SPIN : 0
    this.omega +=
      (goal - this.omega) * Math.min(1, dt * (this.spinning ? 9 : 3.4))
    if (!this.spinning && this.omega < 0.05) this.omega = 0
    this.angle += this.omega * dt
    if (this.omega === 0) {
      this.restless -= dt
      if (this.restless <= 0) return
    }
    const list = this.bodies
    const calm = this.omega === 0 ? 0.9 : 0.996
    const h = dt / 2
    const wall = 1 - BALL
    const min = BALL * 2
    for (let k = 0; k < 2; k++) {
      for (const b of list) {
        b.o = b.p
        b.v[1] -= GRAVITY * h
        if (b.n === this.target && this.steer > 0) {
          // The chosen ball drifts to the hatch while the others tumble.
          const s = this.steer * 0.22
          const to = mul(sub(EXIT, b.p), 9)
          b.v = lerp(b.v, to, s)
        }
        b.p = [b.p[0] + b.v[0] * h, b.p[1] + b.v[1] * h, b.p[2] + b.v[2] * h]
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 0; i < list.length; i++) {
          const a = list[i]
          for (let j = i + 1; j < list.length; j++) {
            const b = list[j]
            const dx = b.p[0] - a.p[0]
            if (dx > min || dx < -min) continue
            const dy = b.p[1] - a.p[1]
            if (dy > min || dy < -min) continue
            const dz = b.p[2] - a.p[2]
            const d2 = dx * dx + dy * dy + dz * dz
            if (d2 >= min * min || d2 === 0) continue
            const d = Math.sqrt(d2)
            const push = (min - d) / d
            const wa =
              a.n === this.target ? 0.1 : b.n === this.target ? 0.9 : 0.5
            const wb = 1 - wa
            a.p[0] -= dx * push * wa
            a.p[1] -= dy * push * wa
            a.p[2] -= dz * push * wa
            b.p[0] += dx * push * wb
            b.p[1] += dy * push * wb
            b.p[2] += dz * push * wb
          }
          const r = len(a.p)
          if (r > wall) a.p = mul(a.p, wall / r)
        }
      }
      for (const b of list) {
        const v = mul(sub(b.p, b.o), calm / h)
        const r = len(b.p)
        if (r > wall - 0.004) {
          const u = mul(cross(AXIS, b.p), this.omega / wall)
          const grip = Math.min(1, 16 * h)
          v[0] += (u[0] - v[0]) * grip
          v[1] += (u[1] - v[1]) * grip
          v[2] += (u[2] - v[2]) * grip
        }
        const max = 7
        const l = len(v)
        b.v = l > max ? mul(v, max / l) : v
        if (l > 0.06) {
          const up = r > 0.01 ? mul(b.p, -1 / r) : ([0, 1, 0] as V3)
          const w = mul(cross(up, b.v), 0.7 / BALL)
          const wl = len(w)
          if (wl > 0.01) {
            b.q = qnorm(qmul(qaxis(mul(w, 1 / wl), wl * h), b.q))
          }
        }
      }
    }
  }
}
