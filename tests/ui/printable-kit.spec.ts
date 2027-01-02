import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import printKits from '../../utils/printKits.json'
import { readAnalyticsEvents } from './analytics'
import { test, expect, expectNoHorizontalOverflow } from './fixtures'
import { createReadyRoom } from './room-setup'

const origin = 'https://coronabingo.com.ar'
const spanishPath = '/cartones-de-bingo-para-imprimir'
const englishPath = '/en/printable-bingo-cards'
const pages = {
  es: {
    path: spanishPath,
    title: 'Cartones de bingo para imprimir gratis en PDF | Coronabingo',
    button: '54 cartones · 11 hojas',
    thanks: '¡Gracias por descargarlo!',
    coffee: 'invitarme a un café',
    contact: ['Escríbeme', '/contact'],
    create: ['Crear una sala', '/'],
    footer: 'Cartones para imprimir',
    sheet:
      'Hoja con 6 cartones de bingo del 1 al 90 para imprimir, en blanco y negro',
  },
  en: {
    path: englishPath,
    title: 'Free printable bingo cards in PDF | Coronabingo',
    button: '54 cards · 11 sheets',
    thanks: 'Thanks for downloading!',
    coffee: 'buy me a coffee',
    contact: ['Write to me', '/en/contact'],
    create: ['Create a room', '/en'],
    footer: 'Printable cards',
    sheet:
      'Sheet of 6 printable bingo cards with numbers from 1 to 90, in black and white',
  },
}

for (const lang of ['es', 'en'] as const) {
  const copy = pages[lang]

  test(`${lang} kit downloads the chosen PDF, thanks and counts it once`, async ({
    page,
  }) => {
    await page.goto(copy.path)
    await expect(page.locator('#language')).toHaveValue(lang)
    const links = page.locator('main a[href^="/print-kits/"]')
    expect(
      await links.evaluateAll(all =>
        all.map(link => link.getAttribute('href')),
      ),
    ).toEqual(printKits[lang].map(({ file }) => `/print-kits/${file}`))
    await expect(page.getByText(copy.thanks)).toHaveCount(0)

    const link = page.getByRole('link', { name: copy.button })
    await link.focus()
    const downloading = page.waitForEvent('download')
    await page.keyboard.press('Enter')
    const download = await downloading
    expect(download.suggestedFilename()).toBe('coronabingo-54.pdf')
    const { file } = printKits[lang][2]
    expect(
      createHash('sha256')
        .update(readFileSync(await download.path()))
        .digest('hex')
        .slice(0, 12),
    ).toBe(file.split('.')[1])

    const thanks = page.getByRole('status').filter({ hasText: copy.thanks })
    await expect(thanks).toBeVisible()
    await expect(link).toBeFocused()
    await expect(
      thanks.getByRole('link', { name: copy.coffee }),
    ).toHaveAttribute('href', 'https://cafecito.app/durancristhian')
    await expect(
      thanks.getByRole('link', { name: copy.contact[0] }),
    ).toHaveAttribute('href', copy.contact[1])
    await thanks.getByRole('link', { name: copy.coffee }).click()
    expect(await readAnalyticsEvents(page)).toEqual([
      {
        eventName: 'print_kit_downloaded',
        eventParams: {
          card_count: 54,
          schema_version: 'v1',
          ui_language: lang,
        },
      },
      {
        eventName: 'donation_opened',
        eventParams: {
          donation_place: 'kit_download',
          schema_version: 'v1',
          ui_language: lang,
        },
      },
    ])
    await expect(
      page
        .getByRole('main')
        .getByRole('link', { name: copy.create[0], exact: true }),
    ).toHaveAttribute('href', copy.create[1])
  })

  test(`${lang} kit has its own address, metadata and layout`, async ({
    page,
  }) => {
    const response = await page.goto(`${copy.path}?from=test`)
    expect(response?.status()).toBe(200)
    const html = await response!.text()
    for (const { file } of printKits[lang]) expect(html).toContain(file)
    for (const [name, href] of [
      ['canonical', `${origin}${copy.path}`],
      ['alternate"][hreflang="es', `${origin}${spanishPath}`],
      ['alternate"][hreflang="en', `${origin}${englishPath}`],
      ['alternate"][hreflang="x-default', `${origin}${spanishPath}`],
    ]) {
      await expect(page.locator(`link[rel="${name}"]`)).toHaveAttribute(
        'href',
        href,
      )
    }
    await expect(page).toHaveTitle(copy.title)
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
    for (const width of [320, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await expectNoHorizontalOverflow(page)
      for (const link of await page
        .locator('main a[href^="/print-kits/"]')
        .all())
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(48)
    }
  })

  test(`${lang} kit shows a sheet of cards, also in Markdown`, async ({
    page,
    request,
  }) => {
    await page.goto(copy.path)
    const sheet = page.getByRole('img', { name: copy.sheet })
    await sheet.scrollIntoViewIfNeeded()
    const { ratio, size } = await sheet.evaluate(
      async (image: HTMLImageElement) => {
        await image.decode()
        const { height, width } = image.getBoundingClientRect()
        return {
          ratio: height / width,
          size: [image.naturalWidth, image.naturalHeight],
        }
      },
    )
    expect(size).toEqual([1000, 1414])
    expect(ratio).toBeCloseTo(Math.SQRT2, 1)
    const src = await sheet.getAttribute('src')
    const { 'x-robots-tag': robots } = (await request.get(src!)).headers()
    expect(robots).toBeUndefined()

    const markdown = await (
      await request.get(copy.path, { headers: { Accept: 'text/markdown' } })
    ).text()
    expect(markdown).toContain(`![${copy.sheet}](${origin}${src})`)
    const texts = await page
      .locator('main :is(h1, h2, p, li, summary):not(:empty)')
      .allTextContents()
    expect(texts.length).toBeGreaterThan(20)
    for (const text of texts) expect(markdown).toContain(text)
  })

  test(`${lang} home and game screens link to the kit`, async ({ page }) => {
    await page.goto(lang === 'es' ? '/' : '/en')
    const answer = page.locator('.cb-faq').locator('details', {
      hasText:
        lang === 'es'
          ? '¿Puedo jugar sin pantallas?'
          : 'Can I play without screens?',
    })
    await answer.locator('summary').click()
    await answer
      .getByRole('link', {
        name: lang === 'es' ? 'cartones para imprimir' : 'printable cards',
      })
      .click()
    await expect(page).toHaveURL(new RegExp(`${copy.path}$`))
    if (lang === 'en') return
    await createReadyRoom(page, 'Pie del kit')
    const footerLink = page
      .locator('footer')
      .getByRole('link', { name: copy.footer })
    await expect(footerLink).toHaveAttribute('href', copy.path)
    await page
      .getByTestId('player-row')
      .first()
      .getByRole('button', { name: /^Jugar/ })
      .click()
    await expect(page.getByTestId('bingo-card')).toHaveCount(2)
    await expect(footerLink).toHaveAttribute('href', copy.path)
  })
}

test('changing language moves between both addresses', async ({ page }) => {
  // Vercel answers data requests for the rewritten address with the whole page.
  await page.route('**/_next/data/**/printable-bingo-cards.json*', route =>
    route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html>' }),
  )
  await page.goto(`${spanishPath}?from=test#x`)
  const language = page.locator('#language')
  await language.selectOption('en')
  await expect(page).toHaveURL(new RegExp(`${englishPath}\\?from=test#x$`))
  await expect(
    page.getByRole('link', { name: '12 cards · 4 sheets' }),
  ).toBeVisible()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${origin}${englishPath}`,
  )
  await page.reload()
  await expect(language).toHaveValue('en')
  await language.selectOption('es')
  await expect(page).toHaveURL(new RegExp(`${spanishPath}\\?from=test#x$`))
  await expect(
    page.getByRole('link', { name: '12 cartones · 4 hojas' }),
  ).toBeVisible()
  expect(
    (await readAnalyticsEvents(page)).map(({ eventParams }) => eventParams),
  ).toMatchObject([
    { page_type: 'printable_kit', to_language: 'en' },
    { page_type: 'printable_kit', to_language: 'es' },
  ])
})

test('other addresses of the kit redirect, and its files have a clear name and are not indexed', async ({
  request,
}) => {
  for (const path of [
    `/en${spanishPath}`,
    '/printable-bingo-cards',
    '/es/printable-bingo-cards',
  ]) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(308)
    expect(new URL(response.headers().location, origin).pathname).toBe(
      englishPath,
    )
  }
  for (const { cards, file } of [...printKits.es, ...printKits.en]) {
    const response = await request.head(`/print-kits/${file}`)
    expect(response.status()).toBe(200)
    expect(response.headers()).toMatchObject({
      'content-disposition': `inline; filename="coronabingo-${cards}.pdf"`,
      'content-type': 'application/pdf',
      'x-robots-tag': 'noindex',
      'cache-control': 'public, max-age=31536000, immutable',
    })
  }
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the kit still downloads', async ({ page }) => {
    await page.goto(spanishPath)
    const downloading = page.waitForEvent('download')
    await page.getByRole('link', { name: '12 cartones · 4 hojas' }).click()
    expect((await downloading).suggestedFilename()).toBe('coronabingo-12.pdf')
  })
})
