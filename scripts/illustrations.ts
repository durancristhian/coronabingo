// Turns the text sources of design/illustrations/ into SVG.
// Its README explains the style and the notation.

export const PALETTE: Record<string, string> = {
  R: '#f4776c', // red
  r: '#d2544c',
  rl: '#ffb8b0',
  O: '#f59d52', // orange
  o: '#d67b35',
  ol: '#ffc795',
  Y: '#ffcb55', // yellow
  y: '#e9a530',
  yl: '#ffe6a6',
  G: '#63bd97', // green
  g: '#3f9474',
  gl: '#aee2cb',
  B: '#6fb6dd', // blue
  b: '#4a8fbd',
  bl: '#c2e4f4',
  bd: '#356f99',
  L: '#ab9bea', // lilac
  l: '#8573cf',
  ll: '#dbd3fb',
  N: '#9a6244', // brown
  n: '#74452f',
  nl: '#c48f69',
  S: '#93a6bd', // steel
  s: '#6c8099',
  sl: '#ccd8e4',
  W: '#e9e6f0', // white
  w: '#c8c5d8',
  wl: '#fffdf8',
  K: '#2c3850', // ink
  k: '#4a5874',
  F: '#ffc95c', // faces
  f: '#e8a238',
  C: '#ffe6c4', // cream
  c: '#f3ca9a',
  P: '#ff9f92', // pink
}

const round = (value: number) => String(Math.round(value * 10) / 10)

/** A square with soft sides, rounder than a rectangle and fuller than an ellipse. */
function softSquare([x, y, rx, ry]: number[]) {
  const [left, top, right, bottom] = [x - rx, y - ry, x + rx, y + ry].map(round)
  const [nearLeft, nearRight] = [x - rx * 0.76, x + rx * 0.76].map(round)
  const [nearTop, nearBottom] = [y - ry * 0.76, y + ry * 0.76].map(round)
  const [cx, cy] = [x, y].map(round)

  return (
    `M${left} ${cy}C${left} ${nearTop} ${nearLeft} ${top} ${cx} ${top}` +
    `S${right} ${nearTop} ${right} ${cy} ${nearRight} ${bottom} ${cx} ${bottom}` +
    ` ${left} ${nearBottom} ${left} ${cy}Z`
  )
}

const SHAPES: Record<string, [number[], (values: number[]) => string]> = {
  c: [[3], ([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"`],
  e: [
    [4, 5],
    ([x, y, rx, ry, angle]) =>
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"` +
      (angle ? ` transform="rotate(${angle} ${x} ${y})"` : ''),
  ],
  q: [[4], values => `<path d="${softSquare(values)}"`],
}

function readShape(source: string) {
  const [name, ...rest] = source.split(/\s+/)
  if (!SHAPES[name]) {
    if (!/^M[-\d.\sMLHVCSQTAZ]+$/i.test(source)) {
      throw new Error(`unknown shape "${source}"`)
    }
    return `<path d="${source}"`
  }

  const [counts, write] = SHAPES[name]
  const values = rest.map(Number)
  if (!counts.includes(values.length) || values.some(Number.isNaN)) {
    throw new Error(`wrong numbers in "${source}"`)
  }
  return write(values)
}

function readPart(source: string) {
  const [, color, width, geometry] =
    source.trim().match(/^(\S+)\s+(?:s([\d.]+)\s+)?(.+)$/) || []
  if (!PALETTE[color]) throw new Error(`unknown color in "${source}"`)

  const shape = readShape(geometry)
  const paint = width
    ? `fill="none" stroke="${PALETTE[color]}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`
    : `fill="${PALETTE[color]}"`

  return { shape, element: `${shape} ${paint}/>` }
}

function toSvg(lines: string[]) {
  let clips = 0
  let depth = 0
  const elements = lines.map(line => {
    if (line === '/@') {
      depth--
      return '</g>'
    }
    if (line.startsWith('@')) {
      depth++
      return `<g transform="${line.slice(1)}">`
    }

    const mirrored = line.startsWith('=')
    const [base, ...overlays] = line.slice(mirrored ? 1 : 0).split('>>')
    const { shape, element } = readPart(base)
    let drawing = element
    let clip = ''
    if (overlays.length) {
      const id = `c${++clips}`
      clip = `<clipPath id="${id}">${shape}/></clipPath>`
      drawing += `<g clip-path="url(#${id})">${overlays
        .map(overlay => readPart(overlay).element)
        .join('')}</g>`
    }

    return (
      clip +
      drawing +
      (mirrored ? `<g transform="matrix(-1 0 0 1 64 0)">${drawing}</g>` : '')
    )
  })
  if (depth) throw new Error('a group is not closed')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${elements.join(
    '',
  )}</svg>\n`
}

/** The drawings of one source file, by name. */
export function readIllustrations(source: string) {
  const drawings: Record<string, string[]> = {}
  let current: string[] | undefined
  for (const line of source.split('\n').map(text => text.trim())) {
    if (!line || line.startsWith('#')) continue

    const name = line.match(/^([a-z0-9_/]+):$/)?.[1]
    if (name) {
      if (drawings[name]) throw new Error(`${name} is there twice`)
      current = drawings[name] = []
    } else if (current) current.push(line)
    else throw new Error(`"${line}" comes before the first name`)
  }

  return Object.entries(drawings).map(([name, lines]): [string, string] => {
    try {
      return [name, toSvg(lines)]
    } catch (error) {
      throw new Error(`${name}: ${(error as Error).message}`)
    }
  })
}

/** Where the drawings of each source file go. The favicon has no SVG. */
export const OUTPUTS = {
  backgrounds: 'public/background-cells',
  dreams: 'assets/dreams',
  emojis: 'assets/emojis',
}
