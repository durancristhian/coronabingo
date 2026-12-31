import { Page } from '@playwright/test'
import { test, expect } from './fixtures'

const hydrationMessage = /hydrati|server HTML|server-rendered|Minified React error #(418|423|425)/i

function collectHydrationErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', error => {
    if (hydrationMessage.test(error.message)) errors.push(error.message)
  })
  page.on('console', message => {
    if (
      ['error', 'warning'].includes(message.type()) &&
      hydrationMessage.test(message.text())
    ) {
      errors.push(message.text())
    }
  })
  return errors
}

async function afterHydration(page: Page) {
  // Next mounts the route announcer on the client. Allow recoverable React
  // errors queued during that commit to reach the listeners before asserting.
  await page.locator('#__next-route-announcer__').waitFor({ state: 'attached' })
  await page.evaluate(
    () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
}

for (const locale of ['es', 'en']) {
  for (const route of ['home', 'missing-room']) {
    test(`${locale}: ${route} hydration on entry, reload and navigation`, async ({
      page,
    }, testInfo) => {
      const errors = collectHydrationErrors(page)
      const prefix = locale === 'en' ? '/en' : ''
      const path =
        route === 'home'
          ? `${prefix}/`
          : `${prefix}/room/hyd-01-missing?qa=hydration#qa`
      const attempts: {
        attempt: number
        phase: string
        errors: string[]
      }[] = []

      try {
        for (let attempt = 1; attempt <= 5; attempt++) {
          for (const phase of ['entry', 'reload']) {
            if (phase === 'entry') await page.goto(path)
            else await page.reload()
            await afterHydration(page)
            if (route === 'home') {
              await expect(page.locator('#name')).toBeVisible()
            } else {
              await expect(
                page.getByText(
                  locale === 'en'
                    ? "This room doesn't exist."
                    : 'La sala no existe.',
                  { exact: true },
                ),
              ).toBeVisible()
            }
            attempts.push({ attempt, phase, errors: [...errors] })
            expect(errors, `${path}: ${phase} ${attempt}`).toEqual([])
          }

          // The header uses a document navigation; the locale control uses SPA
          // routing. Exercise both without creating gameplay records.
          if (route === 'missing-room') {
            await page
              .getByRole('link', { name: 'Coronabingo', exact: true })
              .click()
          }
          await expect(page.locator('#name')).toBeVisible()
          await afterHydration(page)
          const timeOrigin = await page.evaluate(() => performance.timeOrigin)
          const otherLocale = locale === 'en' ? 'es' : 'en'
          await page.locator('#language').selectOption(otherLocale)
          await expect(page.locator('#language')).toHaveValue(otherLocale)
          await afterHydration(page)
          expect(await page.evaluate(() => performance.timeOrigin)).toBe(
            timeOrigin,
          )
          attempts.push({ attempt, phase: 'navigation', errors: [...errors] })
          expect(errors).toEqual([])
        }
      } finally {
        await testInfo.attach('hydration-matrix', {
          contentType: 'application/json',
          body: JSON.stringify({ locale, route, attempts }, null, 2),
        })
      }
    })
  }
}

// Replay the first divergent node captured on Production: Auto ads inserts a
// sibling before the layout content. The stubbed SDK below runs this mutation.
const insertAutoAd = `
  window.__hydOriginalHeading = document.querySelector('header .cb-brand');
  const target = document.querySelector('.cb-layout > .cb-layout-main');
  if (!target) throw new Error('Auto-ad replay target is missing');
  const ad = document.createElement('div');
  ad.className = 'google-auto-placed';
  ad.innerHTML = '<ins class="adsbygoogle" data-ad-format="auto"></ins>';
  target.parentNode.insertBefore(ad, target);
`

for (const locale of ['es', 'en']) {
  test(`${locale}: the AdSense loader waits for hydration before executing`, async ({
    page,
  }) => {
    const errors = collectHydrationErrors(page)
    let requests = 0
    await page.route(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6231280485856921',
      route => {
        requests++
        return route.fulfill({
          headers: { 'Access-Control-Allow-Origin': '*' },
          contentType: 'application/javascript',
          body: `(() => {
          window.__hydAdStartedAfterMount = !!document.querySelector('#__next-route-announcer__');
          ${insertAutoAd}
          window.adsbygoogle = { push() {} };
        })();`,
        })
      },
    )
    const response = await page.goto(locale === 'en' ? '/en/' : '/')
    expect(await response?.text()).not.toContain(
      'src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
    )
    await expect(page.locator('.google-auto-placed')).toHaveCount(1)
    await afterHydration(page)
    expect(await page.evaluate('window.__hydAdStartedAfterMount')).toBe(true)
    await page.locator('#language').selectOption(locale === 'en' ? 'es' : 'en')
    await afterHydration(page)
    expect(requests).toBe(1)
    expect(errors).toEqual([])
    expect(
      await page.evaluate(
        "window.__hydOriginalHeading === document.querySelector('header .cb-brand')",
      ),
    ).toBe(true)
  })
}

test.describe('before any script runs', () => {
  test.use({ javaScriptEnabled: false })

  test('the page already uses the fonts of the design', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('body')).toHaveCSS(
      'font-family',
      /^"Atkinson Hyperlegible Next"/,
    )
    await expect(page.locator('body')).toHaveCSS(
      '--cb-font-heading',
      /^["']Bricolage Grotesque["'], ["']Bricolage Grotesque Fallback["']/,
    )
  })
})
