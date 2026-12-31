import { createCanvas, loadImage } from '@napi-rs/canvas'
import { Browser, chromium, Page } from '@playwright/test'
import assert from 'assert'
import { hash } from 'crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { TicketNumbers } from '../interfaces/custom/Ticket'
import { previewSize, printKitPreviews } from '../utils/printKitPreviews'
import {
  cardCounts,
  CARDS_PER_SHEET,
  font,
  Language,
  languages,
  OTHER_SHEETS,
  printKitHtml,
} from './print-kit'

const root = join(__dirname, '..')
const kitsPath = join(root, 'public/print-kits')
const cards: TicketNumbers[] = JSON.parse(
  readFileSync(join(root, 'public/tickets-v2.json'), 'utf8'),
)

/** 210 mm in CSS pixels. */
const SHEET_WIDTH = (210 * 96) / 25.4

/** The same content always gives the same bytes, and so the same name. */
const withoutDates = (pdf: Buffer) =>
  Buffer.from(
    pdf
      .toString('latin1')
      .replace(/\/(CreationDate|ModDate) \(D:\d{14}/g, '/$1 (D:20261229000000'),
    'latin1',
  )

async function createKit(page: Page, language: Language, count: number) {
  await page.setContent(await printKitHtml(language, cards.slice(0, count)))
  assert.ok(
    await page.evaluate(name => document.fonts.check(`12px '${name}'`), font),
    `Install the font ${font} first`,
  )
  const overflowing = await page.evaluate(
    () =>
      Array.from(
        document.querySelectorAll('.content, .slips div, .card, .grid'),
      ).filter(
        element =>
          element.scrollHeight > element.clientHeight + 1 ||
          element.scrollWidth > element.clientWidth + 1,
      ).length,
  )
  assert.strictEqual(overflowing, 0, `Text cut off in ${language} ${count}`)
  const pdf = withoutDates(
    await page.pdf({ preferCSSPageSize: true, printBackground: true }),
  )
  const file = `kit-${language}-${count}.${hash('sha256', pdf).slice(
    0,
    12,
  )}.pdf`
  writeFileSync(join(kitsPath, file), pdf)
  console.log(`${file}: ${Math.round(pdf.length / 1024)} KB`)
  return { cards: count, file, sheets: count / CARDS_PER_SHEET + OTHER_SHEETS }
}

/** The picture of the page: the first sheet of cards, as it is printed. */
async function createPreview(browser: Browser, language: Language) {
  const { width, height } = previewSize
  // Drawn at its final size: resizing blurs it and makes the file larger.
  const page = await browser.newPage({
    deviceScaleFactor: width / SHEET_WIDTH,
  })
  await page.setContent(
    await printKitHtml(language, cards.slice(0, CARDS_PER_SHEET)),
  )
  const sheet = await loadImage(
    await page
      .locator('.sheet')
      .nth(OTHER_SHEETS)
      .screenshot(),
  )
  const canvas = createCanvas(width, height)
  canvas.getContext('2d').drawImage(sheet, 0, 0)
  // Lossless, so the numbers stay sharp.
  const image = await canvas.encode('webp', 100)
  const path = join(root, 'public', printKitPreviews[language])
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, image)
  console.log(`${path}: ${Math.round(image.length / 1024)} KB`)
}

async function generate() {
  mkdirSync(kitsPath, { recursive: true })
  // Without the colored edges that screens add to text.
  const browser = await chromium.launch({ args: ['--disable-lcd-text'] })
  try {
    const lists = await Promise.all(
      languages.map(async language => {
        const page = await browser.newPage()
        const kits = []
        for (const count of cardCounts) {
          kits.push(await createKit(page, language, count))
        }
        await createPreview(browser, language)
        return [language, kits]
      }),
    )
    writeFileSync(
      join(root, 'utils/printKits.json'),
      `${JSON.stringify(Object.fromEntries(lists), null, 2)}\n`,
    )
  } finally {
    await browser.close()
  }
}

generate().catch(error => {
  console.error(error)
  process.exit(1)
})
