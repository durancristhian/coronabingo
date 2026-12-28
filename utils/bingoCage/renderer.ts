// Draws the bingo cage on a 2D canvas. A sphere projects to a circle, so flat
// colour and outlines need no WebGL or 3D library.
import { BALL, Drum, FLOOR, Loose, PITCH } from './physics'
import { Quat, qaxis, qmul, qrot, V3 } from './vectors'
import {
  COLORS,
  colorIndex,
  crank,
  HALF_MERIDIANS,
  INK,
  Lens,
  onCage,
  PAPER,
  POSTS,
  project,
  RINGS,
  SHADES,
} from './stage'

export interface Renderer {
  resize(width: number, height: number, ratio: number, lens: Lens): void
  render(drum: Drum): void
}

const TILT: Quat = qaxis([1, 0, 0], PITCH)
const LABEL = 0.62
const TAU = Math.PI * 2

export function createRenderer(
  canvas: HTMLCanvasElement,
  font: string,
): Renderer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  let w = 0
  let h = 0
  let ratio = 1
  let lens: Lens = { k: 1, cx: 0, cy: 0, end: 0 }
  let labels = new Map<number, HTMLCanvasElement>()

  const label = (n: number) => {
    let sprite = labels.get(n)
    if (sprite) return sprite
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 72
    const c = sprite.getContext('2d') as CanvasRenderingContext2D
    c.fillStyle = PAPER
    c.beginPath()
    c.arc(36, 36, 36, 0, TAU)
    c.fill()
    c.fillStyle = INK
    c.font = `700 44px ${font}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(String(n), 36, 39)
    if (n === 6 || n === 9) c.fillRect(24, 58, 24, 4)
    labels.set(n, sprite)
    return sprite
  }

  const ball = (b: Loose, big = false) => {
    const { x, y, s } = project(b.p, lens)
    const r = BALL * b.g * s
    const color = colorIndex(b.n)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fillStyle = SHADES[color]
    ctx.fill()
    // Flat two-tone volume: the light tone is a second circle, no gradient.
    ctx.beginPath()
    ctx.arc(x - r * 0.1, y - r * 0.12, r * 0.86, 0, TAU)
    ctx.fillStyle = COLORS[color]
    ctx.fill()

    const q = qmul(TILT, b.q)
    const u = qrot(q, [1, 0, 0])
    const v = qrot(q, [0, 1, 0])
    const n = qrot(q, [0, 0, 1])
    const depth = Math.sqrt(1 - LABEL * LABEL)
    for (const side of [1, -1]) {
      if (n[2] * side < 0.12) continue
      ctx.save()
      ctx.transform(
        u[0] * r * side,
        -u[1] * r * side,
        -v[0] * r,
        v[1] * r,
        x + n[0] * depth * r * side,
        y - n[1] * depth * r * side,
      )
      if (big) {
        ctx.beginPath()
        ctx.arc(0, 0, LABEL, 0, TAU)
        ctx.fillStyle = PAPER
        ctx.fill()
        ctx.scale(0.01, 0.01)
        ctx.fillStyle = INK
        ctx.font = `700 76px ${font}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(b.n), 0, 5)
      } else {
        ctx.drawImage(label(b.n), -LABEL, -LABEL, LABEL * 2, LABEL * 2)
      }
      ctx.restore()
    }
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.lineWidth = big ? 2.5 : 1.4
    ctx.strokeStyle = INK
    ctx.stroke()
  }

  const trace = (points: V3[]) => {
    ctx.beginPath()
    points.forEach((p, i) => {
      const a = project(p, lens)
      if (i) ctx.lineTo(a.x, a.y)
      else ctx.moveTo(a.x, a.y)
    })
  }
  const bar = (points: V3[], width: number, color: string) => {
    ctx.lineCap = 'round'
    trace(points)
    ctx.strokeStyle = INK
    ctx.lineWidth = width * lens.k + 4
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.lineWidth = width * lens.k
    ctx.stroke()
  }
  const slab = (points: V3[], color: string) => {
    ctx.lineJoin = 'round'
    trace(points)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.stroke()
  }

  const wires = (angle: number, front: boolean) => {
    const lines: V3[][] = []
    for (let i = 0; i < HALF_MERIDIANS; i++) {
      const turn = angle + (i / HALF_MERIDIANS) * TAU
      lines.push(
        Array.from({ length: 17 }, (_, j) =>
          onCage(-Math.cos((j / 16) * Math.PI), turn),
        ),
      )
    }
    for (const axial of RINGS) {
      lines.push(
        Array.from({ length: 41 }, (_, j) => onCage(axial, (j / 40) * TAU)),
      )
    }
    ctx.beginPath()
    for (const line of lines) {
      let open = false
      let last = project(line[0], lens)
      for (let i = 1; i < line.length; i++) {
        const next = project(line[i], lens)
        const visible = last.z + next.z > 0 === front
        if (visible) {
          if (!open) ctx.moveTo(last.x, last.y)
          ctx.lineTo(next.x, next.y)
        }
        open = visible
        last = next
      }
    }
    ctx.lineJoin = 'round'
    ctx.strokeStyle = front ? INK : '#b3abc9'
    ctx.lineWidth = front ? Math.max(1.2, lens.k * 0.017) : 1.2
    ctx.stroke()
  }

  const stand = () => {
    const a = POSTS.near[1]
    const b = POSTS.far[1]
    const t = 0.11
    // Base slab: top face plus the two visible sides.
    const d: V3 = [0.24 * Math.sin(0.62), 0, 0.24 * Math.cos(0.62)]
    const over = 1.16
    const c1: V3 = [a[0] * over - d[0], FLOOR, a[2] * over - d[2]]
    const c2: V3 = [b[0] * over - d[0], FLOOR, b[2] * over - d[2]]
    const c3: V3 = [b[0] * over + d[0], FLOOR, b[2] * over + d[2]]
    const c4: V3 = [a[0] * over + d[0], FLOOR, a[2] * over + d[2]]
    const low = (p: V3): V3 => [p[0], p[1] - t, p[2]]
    slab([c4, c3, low(c3), low(c4)], '#277a5d')
    slab([c1, c4, low(c4), low(c1)], '#277a5d')
    slab([c1, c2, c3, c4], COLORS[1])
  }

  const chute = (drum: Drum) => {
    const { path } = drum.scene
    const left: V3[] = []
    const right: V3[] = []
    for (let i = 0; i < path.length; i += 3) {
      const p = path[i].p
      const q = path[Math.min(path.length - 1, i + 3)].p
      const o = i + 3 >= path.length ? path[i - 3].p : p
      const dx = q[0] - o[0]
      const dz = q[2] - o[2]
      const l = Math.hypot(dx, dz) || 1
      const y = FLOOR
      const half = BALL * Math.min(path[i].g, 2.4) * 0.95
      left.push([p[0] - (dz / l) * half, y, p[2] + (dx / l) * half])
      right.push([p[0] + (dz / l) * half, y, p[2] - (dx / l) * half])
    }
    // Rounded end, inside the card padding.
    const z = path[path.length - 1].p[2]
    const half = BALL * Math.min(path[path.length - 1].g, 2.4) * 0.95
    const { s } = project([0, FLOOR, z + half], lens)
    const x = (lens.end - lens.cx) / s - half
    for (let i = 0; i <= 12; i++) {
      const turn = Math.PI / 2 - (i / 12) * Math.PI
      left.push([x + Math.cos(turn) * half, FLOOR, z + Math.sin(turn) * half])
    }
    slab([...left, ...right.reverse()], '#fff0bf')
  }

  const funnel = () => {
    const at = (r: number, y: number) =>
      Array.from(
        { length: 25 },
        (_, i): V3 => [
          Math.cos((i / 24) * Math.PI) * r,
          y,
          Math.sin((i / 24) * Math.PI) * r,
        ],
      )
    slab([...at(0.34, -0.98), ...at(0.2, -1.22).reverse()], COLORS[2])
  }

  return {
    resize(width, height, dpr, next) {
      lens = next
      w = width
      h = height
      ratio = Math.min(dpr, 2)
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      labels = new Map()
    },
    render(drum) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, w, h)
      stand()
      bar(POSTS.far, 0.075, COLORS[1])
      chute(drum)
      const o = project([0, 0, 0], lens)
      ctx.beginPath()
      ctx.arc(o.x, o.y, lens.k * 1.01, 0, TAU)
      ctx.fillStyle = '#ebe6ff'
      ctx.fill()
      wires(drum.angle, false)
      drum.bodies
        .map(b => ({ b, z: project(b.p, lens).z }))
        .sort((a, b) => a.z - b.z)
        .forEach(({ b }) => ball({ n: b.n, p: b.p, q: b.q, g: 1 }))
      const drop = drum.incoming
      if (drop && drop.p[1] > -1.25) ball(drop)
      wires(drum.angle, true)
      ctx.beginPath()
      ctx.arc(o.x, o.y, lens.k * 1.01, 0, TAU)
      ctx.strokeStyle = INK
      ctx.lineWidth = 2.5
      ctx.stroke()
      funnel()
      bar(POSTS.near, 0.075, COLORS[1])
      const c = crank(drum.angle)
      bar([c.start, c.hub], 0.06, COLORS[0])
      bar([c.hub, c.arm], 0.06, COLORS[0])
      bar([c.arm, c.grip], 0.1, COLORS[2])
      if (drop && drop.p[1] <= -1.25) ball(drop, true)
      if (drum.shown) ball(drum.shown, true)
      if (drum.leaving) ball(drum.leaving, true)
    },
  }
}
