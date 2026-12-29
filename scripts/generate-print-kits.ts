import { chromium, Page } from '@playwright/test'
import assert from 'assert'
import { hash } from 'crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { TicketNumbers } from '../interfaces/custom/Ticket'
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

/** The picture of the page: the first three sheets of a kit, side by side. */
async function createPreview(page: Page, language: Language) {
  await page.setViewportSize({ width: 1240, height: 561 })
  await page.setContent(await printKitHtml(language, cards.slice(0, 6)))
  await page.addStyleTag({
    content: `body { display: flex; justify-content: space-between; zoom: .5 }
.sheet { background: #fff; border: 3px solid #000; flex: none }`,
  })
  const png = (await page.screenshot({ omitBackground: true })).toString(
    'base64',
  )
  // Compiled for ES5, so nothing async can run inside the page.
  const webp = await page.evaluate(source => {
    const image = new Image()
    image.src = source
    return image.decode().then(() => {
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('2d')?.drawImage(image, 0, 0)
      return canvas.toDataURL('image/webp', 0.8)
    })
  }, `data:image/png;base64,${png}`)
  writeFileSync(
    join(root, `assets/print-kits/sheets-${language}.webp`),
    Buffer.from(webp.split(',')[1], 'base64'),
  )
}

async function generate() {
  mkdirSync(kitsPath, { recursive: true })
  mkdirSync(join(root, 'assets/print-kits'), { recursive: true })
  const browser = await chromium.launch()
  try {
    const lists = await Promise.all(
      languages.map(async language => {
        const page = await browser.newPage()
        const kits = []
        for (const count of cardCounts) {
          kits.push(await createKit(page, language, count))
        }
        await createPreview(page, language)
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
