import { createCanvas } from '@napi-rs/canvas'
import assert from 'assert'
import { hash } from 'crypto'
import { readFileSync } from 'fs'
import jsQR from 'jsqr'
import { join } from 'path'
import { TicketNumbers } from '../interfaces/custom/Ticket'
import {
  cardCounts,
  CARDS_PER_SHEET,
  donation,
  font,
  kits,
  Language,
  languages,
  OTHER_SHEETS,
  printedSteps,
  siteName,
} from './print-kit'
import { numbersOf } from './ticket-generator'

const { getDocument }: typeof import('pdfjs-dist') =
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('pdfjs-dist/legacy/build/pdf.mjs')
type Page = import('pdfjs-dist').PDFPageProxy

const root = join(__dirname, '..')
const read = (path: string) => readFileSync(join(root, path))
const cards: TicketNumbers[] = JSON.parse(
  read('public/tickets-v2.json').toString(),
)
const list = JSON.parse(read('utils/printKits.json').toString())
const POINTS_PER_MM = 72 / 25.4

interface Text {
  bottom: number
  left: number
  size: number
  text: string
}

async function readTexts(page: Page, name: string): Promise<Text[]> {
  const [, , width, height] = page.view
  // What A4 and Letter share, with margins of 10 mm: 190 × 259 mm.
  const side = (width - 190 * POINTS_PER_MM) / 2 - 1
  const top = (height - 259 * POINTS_PER_MM) / 2 - 1
  const { items } = await page.getTextContent()
  return items.flatMap(item => {
    if (!('str' in item) || !item.str.trim()) return []
    const [, , , size, left, bottom] = item.transform
    assert.ok(
      left >= side &&
        left + item.width <= width - side &&
        bottom >= top &&
        bottom + size * 0.7 <= height - top,
      `${name}: "${item.str}" is outside the printable area`,
    )
    return [{ bottom, left, size, text: item.str.trim() }]
  })
}

const joined = (texts: Text[]) => texts.map(({ text }) => text).join(' ')

/** The printed cards, with every number in the cell where it was drawn. */
function readCards(texts: Text[], page: Page, label: string) {
  const [, , width] = page.view
  const left = (width - 190 * POINTS_PER_MM) / 2
  const cell = (190 * POINTS_PER_MM) / 9
  const names = texts
    .filter(({ text }) => text.startsWith(label))
    .sort((a, b) => b.bottom - a.bottom)
  const numbers = texts.filter(
    ({ size, text }) => size > 20 && /^\d+$/.test(text),
  )
  return names.map((name, index) => {
    const end = names[index + 1]?.bottom ?? -Infinity
    const own = numbers.filter(n => n.bottom < name.bottom && n.bottom > end)
    const rows = Array.from(new Set(own.map(n => Math.round(n.bottom)))).sort(
      (a, b) => b - a,
    )
    assert.strictEqual(rows.length, 3, `${name.text} must have three rows`)
    const shown: TicketNumbers = Array.from({ length: 27 }, () => null)
    own.forEach(n => {
      const column = Math.floor((n.left - left) / cell)
      shown[rows.indexOf(Math.round(n.bottom)) * 9 + column] = Number(n.text)
    })
    return { id: Number(name.text.slice(label.length)), numbers: shown }
  })
}

async function readQr(page: Page, dpi: number) {
  const viewport = page.getViewport({ scale: dpi / 72 })
  const width = Math.ceil(viewport.width)
  const height = Math.ceil(viewport.height)
  const canvas = createCanvas(width, height)
  const canvasContext = canvas.getContext('2d')
  await page.render({
    canvas: null,
    canvasContext: (canvasContext as unknown) as CanvasRenderingContext2D,
    viewport,
  }).promise
  const { data } = canvasContext.getImageData(0, 0, width, height)
  return jsQR(new Uint8ClampedArray(data), width, height)?.data
}

async function validateKit(language: Language, index: number) {
  const kit = kits[language]
  const count = cardCounts[index]
  const sheets = count / CARDS_PER_SHEET + OTHER_SHEETS
  const { file, ...shown } = list[language][index]
  assert.deepStrictEqual(shown, { cards: count, sheets })
  const bytes = read(`public/print-kits/${file}`)
  assert.strictEqual(
    file,
    `kit-${language}-${count}.${hash('sha256', bytes).slice(0, 12)}.pdf`,
  )
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 })
    .promise
  assert.strictEqual(pdf.numPages, sheets, `${file} sheets`)
  assert.ok(
    bytes.toString('latin1').includes(font.replace(' ', '')),
    `${file} must embed ${font}`,
  )

  const guidePage = await pdf.getPage(1)
  const guide = joined(await readTexts(guidePage, file)).replace(/\s+/g, ' ')
  for (const text of [
    kit['how-to-play'].title,
    kit.pdf.materials,
    ...printedSteps(kit),
    `${kit.pdf['remote-question']} ${kit.pdf['remote-answer']} ${kit.shownUrl}`,
    `${kit.pdf['donation-question']} ${kit.pdf['donation-answer']} ${donation}`,
  ]) {
    assert.ok(guide.includes(text), `${file} must say "${text}"`)
  }
  for (const dpi of [60, 100, 200]) {
    assert.strictEqual(await readQr(guidePage, dpi), kit.url, `${file} QR`)
  }

  const slips = joined(await readTexts(await pdf.getPage(2), file)).replace(
    /\s+/g,
    ' ',
  )
  const expectedSlips = Array.from(
    { length: 90 },
    (_, i) => `${i + 1} ${kit.dreams[i + 1]}`,
  ).join(' ')
  assert.strictEqual(
    slips,
    `${kit.pdf.numbers} ${kit.pdf['numbers-hint']} ${expectedSlips}`,
  )

  for (let number = OTHER_SHEETS + 1; number <= sheets; number++) {
    const page = await pdf.getPage(number)
    const texts = await readTexts(page, file)
    const first = (number - OTHER_SHEETS - 1) * CARDS_PER_SHEET
    assert.deepStrictEqual(
      readCards(texts, page, kit.pdf.card),
      cards
        .slice(first, first + CARDS_PER_SHEET)
        .map((numbers, i) => ({ id: first + i + 1, numbers })),
      `${file}, sheet ${number}`,
    )
    assert.strictEqual(
      texts.filter(({ text }) => text === siteName).length,
      CARDS_PER_SHEET,
    )
    page.cleanup()
  }
  await pdf.loadingTask.destroy()
  console.log(`${file}: ${count} cards, ${sheets} sheets`)
}

async function validate() {
  assert.ok(cards.every(card => numbersOf(card).length === 15))
  await Promise.all(
    languages.map(async language => {
      assert.strictEqual(list[language].length, cardCounts.length)
      for (let i = 0; i < cardCounts.length; i++) await validateKit(language, i)
    }),
  )
}

validate().catch(error => {
  console.error(error)
  process.exit(1)
})
