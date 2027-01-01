import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { createRoom } from './room-setup'

const origin = 'https://coronabingo.com.ar'
const alternates = [
  { language: 'es', url: `${origin}/` },
  { language: 'en', url: `${origin}/en` },
  { language: 'x-default', url: `${origin}/` },
]

async function readMetadata(page: Page, html?: string) {
  return page.evaluate(source => {
    const doc = source
      ? new DOMParser().parseFromString(source, 'text/html')
      : document
    const contents = (selector: string, attribute: string) =>
      Array.from(doc.head.querySelectorAll(selector), element =>
        element.getAttribute(attribute),
      )

    return {
      title: doc.title,
      canonical: contents('link[rel="canonical"]', 'href'),
      alternates: Array.from(
        doc.head.querySelectorAll('link[rel="alternate"][hreflang]'),
        element => ({
          language: element.getAttribute('hreflang'),
          url: element.getAttribute('href'),
        }),
      ),
      robots: contents('meta[name="robots"]', 'content'),
      description: contents('meta[name="description"]', 'content'),
      ogTitle: contents('meta[property="og:title"]', 'content'),
      ogDescription: contents('meta[property="og:description"]', 'content'),
      ogUrl: contents('meta[property="og:url"]', 'content'),
      ogLocale: contents('meta[property="og:locale"]', 'content'),
      ogImage: contents('meta[property="og:image"]', 'content'),
      ogImageSize: [
        ...contents('meta[property="og:image:width"]', 'content'),
        ...contents('meta[property="og:image:height"]', 'content'),
      ],
      ogImageAlt: contents('meta[property="og:image:alt"]', 'content'),
      twitterImage: contents('meta[name="twitter:image"]', 'content'),
      twitterTitle: contents('meta[name="twitter:title"]', 'content'),
      twitterDescription: contents(
        'meta[name="twitter:description"]',
        'content',
      ),
      twitterUrl: contents('meta[name="twitter:url"]', 'content'),
    }
  }, html)
}

for (const locale of ['es', 'en']) {
  const canonical = locale === 'es' ? `${origin}/` : `${origin}/en`
  const title =
    locale === 'es'
      ? 'Bingo online gratis con amigos | Coronabingo'
      : 'Free online bingo with friends | Coronabingo'

  test(`${locale} homepage metadata is stable across aliases, query and hydration`, async ({
    page,
  }) => {
    const paths = locale === 'es' ? ['/', '/es', '/es/'] : ['/en', '/en/']
    for (const path of paths) {
      const response = await page.goto(`${path}?seo_test=1#tutorial`)
      expect(response?.status()).toBe(200)
      const initial = await readMetadata(page, await response!.text())
      expect(initial).toMatchObject({
        title,
        canonical: [canonical],
        alternates,
        robots: [],
        ogTitle: [title],
        twitterTitle: [title],
        ogUrl: [canonical],
        twitterUrl: [canonical],
      })
      expect(initial.description).toHaveLength(1)
      expect(initial.description[0]).toContain(
        locale === 'es' ? 'Sin registro' : 'No sign-up',
      )
      expect(initial.ogDescription).toEqual(initial.description)
      expect(initial.twitterDescription).toEqual(initial.description)

      // Locale controls become usable after hydration. Changing language also
      // exercises next/head replacement during a real client-side navigation.
      await page
        .locator('#language')
        .selectOption(locale === 'es' ? 'en' : 'es')
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        locale === 'es' ? `${origin}/en` : `${origin}/`,
      )
      await page.locator('#language').selectOption(locale)
      await expect.poll(() => readMetadata(page)).toEqual(initial)
    }
  })

  test(`${locale} room, setup and player pages are noindex before and after hydration`, async ({
    page,
  }) => {
    const prefix = locale === 'es' ? '' : '/en'
    for (const child of ['', '/admin', '/seo-private-player']) {
      const response = await page.goto(
        `${prefix}/room/seo-private-room${child}?secret=seo-private-query`,
      )
      const initial = await readMetadata(page, await response!.text())
      expect(initial).toMatchObject({
        canonical: [],
        alternates: [],
        robots: ['noindex'],
        ogUrl: [],
        twitterUrl: [],
      })
      expect(initial.description).toHaveLength(1)
      expect(initial.title).not.toBe(title)
      expect(initial.ogTitle).toEqual([initial.title])
      expect(initial.twitterTitle).toEqual([initial.title])
      expect(JSON.stringify(initial)).not.toContain('seo-private')
      await expect(page.locator('#language')).toHaveValue(locale)
      await expect.poll(() => readMetadata(page)).toEqual(initial)
    }
  })
}

test('pages share the image of the language in its address', async ({
  page,
}) => {
  const images: string[] = []
  for (const [locale, prefix] of [
    ['es', ''],
    ['en', '/en'],
  ]) {
    const kit =
      locale === 'es'
        ? '/cartones-de-bingo-para-imprimir'
        : '/en/printable-bingo-cards'
    const paths = [
      prefix || '/',
      kit,
      `${prefix}/about`,
      `/${locale}/room/seo-private-room`, // As shared from the game.
      `${prefix}/room/seo-private-room/seo-private-player`,
    ]
    for (const path of paths) {
      const response = await page.goto(path)
      const metadata = await readMetadata(page, await response!.text())
      expect(metadata.ogImage).toEqual([
        expect.stringMatching(
          new RegExp(
            `^${origin}/_next/static/media/coronabingo-${locale}\\.\\w+\\.jpg$`,
          ),
        ),
      ])
      expect(metadata.twitterImage).toEqual(metadata.ogImage)
      expect(metadata.ogLocale).toEqual([locale === 'es' ? 'es_AR' : 'en_US'])
      expect(metadata.ogImageSize).toEqual(['1200', '630'])
      expect(metadata.ogImageAlt).toEqual([
        expect.stringContaining(locale === 'es' ? '¿Jugamos' : "Let's play"),
      ])
      images.push(metadata.ogImage[0]!)
    }
  }

  const [spanish, english, ...others] = [...new Set(images)]
  expect(others).toEqual([])
  for (const url of [spanish, english]) {
    // The address names Production: ask this server for the same file.
    const size = await page.evaluate(async path => {
      const response = await fetch(path)
      const blob = await response.blob()
      const { height, width } = await createImageBitmap(blob)
      return { height, kilobytes: blob.size / 1024, type: blob.type, width }
    }, new URL(url).pathname)
    expect(size).toMatchObject({ height: 630, type: 'image/jpeg', width: 1200 })
    // WhatsApp asks for less than this.
    expect(size.kilobytes).toBeLessThan(600)
  }
})

test('creating a room replaces homepage metadata and browser back restores it', async ({
  page,
}) => {
  await createRoom(page, 'SEO private room name')
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(
    0,
  )
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex',
  )
  expect(await readMetadata(page)).toMatchObject({
    title: 'Preparar sala | Coronabingo',
    canonical: [],
    alternates: [],
    ogUrl: [],
    twitterUrl: [],
  })
  expect(JSON.stringify(await readMetadata(page))).not.toContain(
    'SEO private room name',
  )
  await page.goBack()
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(
    1,
  )
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${origin}/`,
  )
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  expect((await readMetadata(page)).alternates).toEqual(alternates)
})

test('discovery files list only canonical public pages and errors remain 404', async ({
  request,
  page,
}) => {
  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  expect(robots.headers()['content-type']).toContain('text/plain')
  expect(await robots.text()).toContain(`Sitemap: ${origin}/sitemap.xml`)
  const groups = (await robots.text())
    .replace(/^#.*\n/gm, '')
    .split(/\n{2,}/)
    .map(group => group.trim().split('\n'))
  const rulesFor = (agent: string) =>
    groups
      .filter(lines =>
        lines.some(
          line => line.toLowerCase() === `user-agent: ${agent.toLowerCase()}`,
        ),
      )
      .map(lines => lines.filter(line => /^(Dis)?allow:/i.test(line)))
  // Search engines must reach the rooms to read their noindex, and a shared
  // room needs its preview: none of them may have rules of their own.
  expect(rulesFor('*')).toEqual([['Allow: /']])
  for (const agent of [
    'Googlebot',
    'Bingbot',
    'OAI-SearchBot',
    'Mediapartners-Google',
    'facebookexternalhit',
    'WhatsApp',
  ])
    expect(rulesFor(agent)).toEqual([])
  // AI agents may read the public pages, not use the game.
  for (const agent of [
    'Claude-User',
    'Claude-Agent',
    'ChatGPT-User',
    'GPTBot',
    'ClaudeBot',
  ])
    expect(rulesFor(agent)).toEqual([
      [
        'Allow: /',
        'Disallow: /room/',
        'Disallow: /es/room/',
        'Disallow: /en/room/',
      ],
    ])

  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  expect(sitemap.headers()['content-type']).toContain('xml')
  const urls = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) throw new Error('Invalid sitemap XML')
    return Array.from(
      doc.querySelectorAll('loc'),
      element => element.textContent,
    )
  }, await sitemap.text())
  expect(urls).toEqual([
    `${origin}/`,
    `${origin}/en`,
    `${origin}/cartones-de-bingo-para-imprimir`,
    `${origin}/en/printable-bingo-cards`,
    ...['', '/en'].flatMap(prefix =>
      ['about', 'contact', 'privacy'].map(path => `${origin}${prefix}/${path}`),
    ),
  ])
  for (const url of urls) {
    const response = await request.get(new URL(url!).pathname, {
      maxRedirects: 0,
    })
    expect(response.status()).toBe(200)
  }

  for (const path of ['/seo-missing-page', '/en/seo-missing-page']) {
    const response = await page.goto(path)
    expect(response?.status()).toBe(404)
    const metadata = await readMetadata(page, await response!.text())
    expect(metadata).toMatchObject({
      canonical: [],
      alternates: [],
      robots: ['noindex'],
      description: [],
      ogUrl: [],
    })
    expect(metadata.title).toContain('404')

    const en = path.startsWith('/en')
    const main = page.locator('main')
    await expect(page.locator('html')).toHaveAttribute('lang', en ? 'en' : 'es')
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(
      en ? "We couldn't find this page" : 'No encontramos esta página',
    )
    await expect(
      main.getByRole('link', {
        name: en ? 'Go to the home page' : 'Ir al inicio',
      }),
    ).toHaveAttribute('href', en ? '/en' : '/')
    await expect(
      main.getByRole('link', {
        name: en ? 'Printable cards' : 'Cartones para imprimir',
      }),
    ).toHaveAttribute(
      'href',
      en ? '/en/printable-bingo-cards' : '/cartones-de-bingo-para-imprimir',
    )
    await expect(page.locator('.cb-ad-reservation')).toHaveCount(0)
    await expect(page.locator('footer a[hreflang]')).toHaveCount(0)
  }
})
