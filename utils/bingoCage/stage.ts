// Shapes, colours and placement of the bingo cage.
import { AXIS, BALL, CAMERA, createScene, FLOOR, PITCH, Scene } from './physics'
import { add, cross, mul, norm, V3 } from './vectors'

// Canvas cannot read CSS tokens: keep in step with design-system.css.
export const COLORS = ['#ffd166', '#75c9a7', '#ff8c82', '#c9bdf4', '#f4a261']
export const SHADES = ['#e6b440', '#58ab8a', '#e0695f', '#a898de', '#d98645']
export const INK = '#2c3850'
export const PAPER = '#fffdf8'
/** One colour per ten. */
export const colorIndex = (n: number) => Math.floor(n / 10) % COLORS.length

const E1: V3 = norm(cross([0, 1, 0], AXIS))
const E2: V3 = cross(AXIS, E1)
export const HALF_MERIDIANS = 10
export const RINGS = [-0.62, 0, 0.62]

/** Point of the cage at an axial position and a turn around the axis. */
export function onCage(axial: number, turn: number): V3 {
  const r = Math.sqrt(Math.max(0, 1 - axial * axial))
  return add(
    mul(AXIS, axial),
    add(mul(E1, r * Math.cos(turn)), mul(E2, r * Math.sin(turn))),
  )
}

const near: V3 = mul(AXIS, 1.1)
const far: V3 = mul(AXIS, -1.1)
export const POSTS = {
  near: [near, [near[0], FLOOR, near[2]]] as V3[],
  far: [far, [far[0], FLOOR, far[2]]] as V3[],
}
export const crank = (angle: number) => {
  const hub = mul(AXIS, 1.17)
  const arm = add(
    hub,
    add(mul(E1, 0.27 * Math.cos(angle)), mul(E2, 0.27 * Math.sin(angle))),
  )
  return { start: mul(AXIS, 1.0), hub, arm, grip: add(arm, mul(AXIS, 0.14)) }
}

export interface Lens {
  k: number
  cx: number
  cy: number
  /** Right end of the lane, in pixels. */
  end: number
}
interface Projected {
  x: number
  y: number
  z: number
  /** Pixels per world unit at that depth. */
  s: number
}
const C = Math.cos(PITCH)
const S = Math.sin(PITCH)
export function project(p: V3, lens: Lens): Projected {
  const y = p[1] * C - p[2] * S
  const z = p[1] * S + p[2] * C
  const s = (lens.k * CAMERA) / (CAMERA - z)
  return { x: lens.cx + p[0] * s, y: lens.cy - y * s, z, s }
}

/** In CSS pixels, like the measures below. */
export const CAGE_HEIGHT = 152
/** Space for the dream illustration next to the ball. */
export const DREAM_SIZE = 56
const GAP = 6
/** Room for the outlines inside the canvas. */
const EDGE = 2
const UNIT = CAGE_HEIGHT / 3.02
const BALL_SIZE = CAGE_HEIGHT * 0.4

/** Free area over the resting ball, at the right of the cage. */
export const TEXT_AREA = {
  height: CAGE_HEIGHT - BALL_SIZE - 14,
  left: EDGE + UNIT * 2.55,
}

/** Wider than tall: cage at the left; ball, then dream, at the right. */
export function arrange(
  width: number,
  dream: boolean,
): { lens: Lens; scene: Scene } {
  const lens = {
    k: UNIT,
    cx: EDGE + UNIT * 1.43,
    cy: EDGE + UNIT * 1.02,
    end: width - EDGE,
  }
  // Size and place of the resting ball, from pixels back to world units.
  let near = 2.5
  let s = UNIT
  for (let i = 0; i < 3; i++) {
    s = project([0, FLOOR + BALL * near, 0.8], lens).s
    near = BALL_SIZE / 2 / (BALL * s)
  }
  const side = dream ? DREAM_SIZE : 0
  const x = width - side - GAP - BALL_SIZE / 2
  // The previous ball leaves behind the dream, or shrinks away without it.
  const exit = (dream ? BALL_SIZE / 2 + GAP + side / 2 : BALL_SIZE / 2) / s
  return { lens, scene: createScene((x - lens.cx) / s, near, exit) }
}
