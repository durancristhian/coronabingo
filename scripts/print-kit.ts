import { toString as createQr } from 'qrcode'
import { TicketNumbers } from '../interfaces/custom/Ticket'
import en from '../locales/en/printableKit.json'
import enPlayer from '../locales/en/playerId.json'
import es from '../locales/es/printableKit.json'
import esPlayer from '../locales/es/playerId.json'

export type Language = 'en' | 'es'
export const languages: Language[] = ['es', 'en']
/** Whole sheets of six cards. Each kit starts with the cards of the smaller. */
export const cardCounts = [12, 24, 54, 102, 504, 1440]
export const CARDS_PER_SHEET = 6
/** Before the cards: the instructions and the numbers to draw. */
export const OTHER_SHEETS = 2
const DRAW_STEP = 2
export const font = 'Liberation Sans'
export const siteName = 'coronabingo.com.ar'
export const donation = 'cafecito.app/durancristhian'

export const kits = {
  es: {
    ...es,
    dreams: esPlayer.dreams as Record<string, string>,
    // Never add parameters: a printed code cannot be corrected.
    url: `https://${siteName}/`,
    shownUrl: siteName,
  },
  en: {
    ...en,
    dreams: enPlayer.dreams as Record<string, string>,
    url: `https://${siteName}/en`,
    shownUrl: `${siteName}/en`,
  },
}
type Kit = typeof kits[Language]

// 190 × 259 mm: what A4 and Letter share with margins of 10 mm.
const css = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font-family: '${font}'; color: #000 }
.sheet { width: 210mm; height: 296.8mm; padding: 18.9mm 10mm; break-after: page; overflow: hidden }
.content { height: 259mm; overflow: hidden }
.card { height: 43mm; padding: 1.2mm 0; border-bottom: .2mm dashed #888 }
.card:last-child { border: 0 }
.card-header { display: flex; justify-content: space-between; font-size: 9pt; height: 4.3mm }
.grid { display: grid; grid-template-columns: repeat(9, 1fr); grid-template-rows: repeat(3, 1fr); height: 36mm; border: .5mm solid #000 }
.grid div { border: .2mm solid #000; display: flex; align-items: center; justify-content: center; font-size: 25pt; font-weight: 700 }
.grid .empty { background: #ddd }
h1 { margin: 0 0 6mm; font-size: 26pt }
h2 { margin: 0 0 1mm; font-size: 16pt }
.hint { font-size: 9pt; margin: 0 0 2mm }
.guide { font-size: 15pt; line-height: 1.45 }
.guide li { margin-bottom: 3.5mm }
.links { display: flex; gap: 6mm; align-items: center; border-top: .4mm solid #000; padding-top: 6mm; margin-top: 8mm }
.qr { width: 36mm; height: 36mm; flex: none }
.qr svg { display: block; width: 100%; height: 100% }
.slips { display: grid; grid-template-columns: repeat(10, 1fr); grid-template-rows: repeat(9, 1fr); height: 245mm; border: .2mm dashed #888 }
.slips div { border: .2mm dashed #888; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; font-size: 8pt; line-height: 1.1; padding: .5mm }
.slips b { font-size: 28pt; margin-bottom: 1.5mm }`

const sheet = (content: string) =>
  `<div class="sheet"><div class="content">${content}</div></div>`

/** The steps of the page. Only the printed slips show meanings to call out. */
export const printedSteps = ({ 'how-to-play': { steps }, pdf }: Kit) =>
  steps.map((step, index) =>
    index === DRAW_STEP ? `${step} ${pdf['meaning-hint']}` : step,
  )

const guideSheet = (kit: Kit, qr: string) => {
  const { 'how-to-play': guide, pdf, shownUrl } = kit
  return sheet(`<h1>${guide.title}</h1>
<div class="guide"><p>${pdf.materials}</p>
<ol>${printedSteps(kit)
    .map(step => `<li>${step}</li>`)
    .join('')}</ol>
<div class="links"><div class="qr">${qr}</div>
<div><b>${pdf['remote-question']}</b> ${
    pdf['remote-answer']
  } ${shownUrl}<br><br>
<b>${pdf['donation-question']}</b> ${pdf['donation-answer']} ${donation}</div>
</div></div>`)
}

const slipsSheet = ({ dreams, pdf }: Kit) =>
  sheet(`<h2>${pdf.numbers}</h2><p class="hint">${pdf['numbers-hint']}</p>
<div class="slips">${Object.keys(dreams)
    .map(number => `<div><b>${number}</b>${dreams[number]}</div>`)
    .join('')}</div>`)

const card = ({ pdf }: Kit, numbers: TicketNumbers, id: number) =>
  `<div class="card"><div class="card-header"><b>${pdf.card} ${id}</b>
<span>${siteName}</span></div><div class="grid">${numbers
    .map(n => (n ? `<div>${n}</div>` : '<div class="empty"></div>'))
    .join('')}</div></div>`

export async function printKitHtml(language: Language, cards: TicketNumbers[]) {
  const kit = kits[language]
  const qr = await createQr(kit.url, {
    type: 'svg',
    errorCorrectionLevel: 'Q',
    margin: 4,
  })
  let sheets = guideSheet(kit, qr) + slipsSheet(kit)
  for (let first = 0; first < cards.length; first += CARDS_PER_SHEET) {
    sheets += sheet(
      cards
        .slice(first, first + CARDS_PER_SHEET)
        .map((numbers, index) => card(kit, numbers, first + index + 1))
        .join(''),
    )
  }
  return `<!DOCTYPE html><html lang="${language}"><meta charset="utf-8"><title>${kit.pdf.title}</title><style>${css}</style>${sheets}</html>`
}
