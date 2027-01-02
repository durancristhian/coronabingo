import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { OUTPUTS, readIllustrations } from './illustrations'

// Draws every illustration again from design/illustrations/.
// See its README.md for the style, the notation and what to check.
const root = join(__dirname, '..')
const sheetFile = join(root, '.local/illustrations.html')
const CURSORS = { 'poroto-md': 50, 'poroto-sm': 25 }
const FAVICON_SIZES = [16, 32, 48]

const read = (name: string) =>
  readIllustrations(
    readFileSync(join(root, `design/illustrations/${name}.txt`), 'utf8'),
  )

const write = (file: string, content: string | Buffer) => {
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), content)
}

async function draw(svg: string, size: number, viewBox = '0 0 64 64') {
  const canvas = createCanvas(size, size)
  const sized = svg.replace(
    'viewBox="0 0 64 64"',
    `width="${size}" height="${size}" viewBox="${viewBox}"`,
  )
  canvas
    .getContext('2d')
    .drawImage(await loadImage(Buffer.from(sized)), 0, 0, size, size)
  return canvas
}

/** An image shows only its 64 units, so what goes past them looks cut off. */
async function isCutOff(svg: string) {
  const size = 320
  const edge = size / 10
  const canvas = await draw(svg, size, '-8 -8 80 80')
  const { data } = canvas.getContext('2d').getImageData(0, 0, size, size)
  let outside = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside =
        x >= edge && x < size - edge && y >= edge && y < size - edge
      if (!inside && data[(y * size + x) * 4 + 3] > 60) outside++
    }
  }
  return outside > 10
}

/** An .ico is a list of PNG images with a small header. */
function toIco(images: { size: number; png: Buffer }[]) {
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ png, size }, index) => {
    const entry = 6 + index * 16
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images.map(({ png }) => png)])
}

const meanings: Record<string, string> = JSON.parse(
  readFileSync(join(root, 'locales/es/playerId.json'), 'utf8'),
).dreams

const toSheet = (drawings: [string, string][]) => `<!doctype html>
<meta charset="utf-8" />
<title>Illustrations</title>
<style>
  body { background: #fff4de; display: grid; font: 12px sans-serif; gap: 16px;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)) }
  p { margin: 0 } img:nth-child(3) { background: #e5e7eb }
</style>
${drawings
  .map(([name, svg]) => {
    const source = `data:image/svg+xml;base64,${Buffer.from(svg).toString(
      'base64',
    )}`
    return `<div>${[96, 48, 35]
      .map(size => `<img alt="" src="${source}" width="${size}" />`)
      .join('\n')}<p>${name} ${meanings[
      name.match(/dreams\/(\d+)/)?.[1] || ''
    ] || ''}</p></div>`
  })
  .join('\n')}
`

async function main() {
  const drawings = Object.entries(OUTPUTS).flatMap(([source, folder]) =>
    read(source).map(([name, svg]): [string, string] => [
      `${folder}/${name}.svg`,
      svg,
    ]),
  )
  const [favicon] = read('favicon')

  const all = [...drawings, favicon]
  const cutOff: string[] = []
  for (const [name, svg] of all) if (await isCutOff(svg)) cutOff.push(name)
  if (cutOff.length) {
    throw new Error(`Outside the 64-unit frame: ${cutOff.join(', ')}`)
  }

  for (const [file, svg] of drawings) write(file, svg)

  const bean = drawings.find(([file]) => file.endsWith('/poroto.svg'))![1]
  for (const [name, size] of Object.entries(CURSORS)) {
    const canvas = await draw(bean, size)
    write(`public/cursor/${name}.png`, canvas.toBuffer('image/png'))
  }

  const images = []
  for (const size of FAVICON_SIZES) {
    const canvas = await draw(favicon[1], size)
    images.push({ png: canvas.toBuffer('image/png'), size })
  }
  write('public/favicon.ico', toIco(images))

  mkdirSync(dirname(sheetFile), { recursive: true })
  writeFileSync(sheetFile, toSheet(all))
  console.log(`Drew ${all.length} illustrations. See them in ${sheetFile}`)
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
