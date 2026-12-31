import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'

for (const lang of ['es', 'en']) {
  const prefix = lang === 'en' ? '/en' : ''
  test(`${lang} content navigation stays on the current origin in HTML and Markdown`, async ({
    page,
    request,
  }) => {
    for (const name of ['about', 'contact', 'privacy']) {
      const path = `${prefix}/${name}`
      const response = await page.goto(path)
      const currentOrigin = new URL(page.url()).origin
      const expected = [
        prefix || '/',
        ...['about', 'contact', 'privacy'].map(name => `${prefix}/${name}`),
      ]
      const links = page.locator('article nav a[href^="/"]')
      expect(
        await links.evaluateAll(elements =>
          elements.map(element => element.getAttribute('href')),
        ),
      ).toEqual(expected)
      const initial = await response!.text()
      for (const href of expected) expect(initial).toContain(`href="${href}"`)
      const markdown = await request.get(path, {
        headers: { Accept: 'text/markdown' },
      })
      expect(
        [...(await markdown.text()).matchAll(/\]\((\/[^)]*)\)/g)].map(
          match => match[1],
        ),
      ).toEqual(expected)
      await expect(
        page.locator('article a[href="mailto:durancristhiandev@gmail.com"]'),
      ).toHaveCount(1)
      await expect(
        page.locator('article a[href="https://twitter.com/corona_bingo"]'),
      ).toHaveCount(1)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://coronabingo.com.ar${path}`,
      )
      await page
        .locator(
          `article a[href="${prefix}/${
            name === 'about' ? 'contact' : 'about'
          }"]`,
        )
        .click()
      expect(new URL(page.url()).origin).toBe(currentOrigin)
      expect(new URL(page.url()).pathname).toBe(
        `${prefix}/${name === 'about' ? 'contact' : 'about'}`,
      )
      await expect(page.locator('#language')).toHaveValue(lang)
    }
  })

  test(`${lang} footer groups reflow together and retain link destinations`, async ({
    page,
  }, testInfo) => {
    await page.goto(`${prefix}/contact`)
    const footer = page.locator('footer')
    const group = (id: string) =>
      footer.locator(`nav[aria-labelledby="footer-${id}"]`)
    const play = group('play')
    const project = group('project')
    const participate = group('participate')
    for (const [nav, title] of [
      [play, lang === 'es' ? 'Jugar' : 'Play'],
      [project, lang === 'es' ? 'El proyecto' : 'The project'],
      [participate, lang === 'es' ? 'Participa' : 'Get involved'],
    ] as const)
      await expect(nav.getByRole('heading')).toHaveText(title)
    for (const name of ['about', 'contact', 'privacy'])
      await expect(project.locator(`a[href="${prefix}/${name}"]`)).toHaveCount(
        1,
      )
    await expect(
      play.getByRole('link', {
        name: lang === 'es' ? 'Crear una sala' : 'Create a room',
      }),
    ).toHaveAttribute('href', prefix || '/')
    await expect(
      play.getByRole('link', {
        name: lang === 'es' ? 'Cartones para imprimir' : 'Printable cards',
      }),
    ).toHaveAttribute(
      'href',
      lang === 'es'
        ? '/cartones-de-bingo-para-imprimir'
        : '/en/printable-bingo-cards',
    )
    for (const [id, href] of [
      ['feedback-form', 'https://forms.gle/egSBrsKSFnEgabff7'],
      ['coronabingo-twitter', 'https://twitter.com/corona_bingo'],
      ['donate', 'https://cafecito.app/durancristhian'],
    ]) {
      await expect(participate.locator(`#${id}`)).toHaveAttribute('href', href)
      await expect(participate.locator(`#${id}`)).toHaveAttribute(
        'target',
        '_blank',
      )
    }
    for (const width of [320, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await footer.scrollIntoViewIfNeeded()
      const [first, second, third] = await Promise.all(
        [play, project, participate].map(async nav => {
          const box = await nav.boundingBox()
          if (!box) throw new Error('A footer group is missing')
          return box
        }),
      )
      // Two columns on a phone, one row with every group on a computer.
      expect(Math.abs(first.y - second.y)).toBeLessThan(1)
      expect(second.x).toBeGreaterThan(first.x + first.width)
      if (width < 900) {
        expect(Math.abs(first.x - third.x)).toBeLessThan(1)
        expect(third.y).toBeGreaterThanOrEqual(second.y + second.height)
      } else {
        expect(Math.abs(first.y - third.y)).toBeLessThan(1)
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
      for (const link of await footer.getByRole('link').all())
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      if (width === 320 || width === 1280)
        await footer.screenshot({
          path: testInfo.outputPath(`footer-${lang}-${width}.png`),
        })
    }
    const firstLink = project.locator(`a[href="${prefix}/about"]`)
    await firstLink.focus()
    await expect(firstLink).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`${prefix}/about$`))
  })
}

test('each public page links to its other language from the footer', async ({
  page,
}) => {
  for (const [es, en] of [
    ['/', '/en'],
    ['/cartones-de-bingo-para-imprimir', '/en/printable-bingo-cards'],
    ...['about', 'contact', 'privacy'].map(name => [`/${name}`, `/en/${name}`]),
  ])
    for (const [from, to, name, lang] of [
      [es, en, 'English version', 'en'],
      [en, es, 'Versión en español', 'es'],
    ]) {
      const response = await page.goto(from)
      // Search engines read it before any script runs.
      expect(await response!.text()).toContain(name)
      const link = page.locator('footer').getByRole('link', { name })
      await expect(link).toHaveAttribute('href', to)
      await expect(link).toHaveAttribute('lang', lang)
      await link.click()
      await expect(page).toHaveURL(new URL(to, page.url()).href)
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
    }
  expect(
    (await readAnalyticsEvents(page)).filter(
      ({ eventName }) => eventName === 'language_changed',
    ),
  ).toHaveLength(10)
})
