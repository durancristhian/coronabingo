// Takes assets/social/ from the scene that draws it with the app's own pieces:
// node scripts/share-image.js http://localhost:3000
const { chromium } = require('@playwright/test')
const { join } = require('path')

const origin = process.argv[2] || 'http://localhost:3000'

const take = async () => {
  const browser = await chromium.launch({
    // Linux would space the letters in its own way.
    args: ['--font-render-hinting=none'],
  })
  try {
    const page = await browser.newPage({
      deviceScaleFactor: 2,
      viewport: { height: 315, width: 600 },
    })
    for (const [language, prefix] of [
      ['es', ''],
      ['en', '/en'],
    ]) {
      await page.goto(`${origin}${prefix}/kitchen-sink/imagen-para-compartir`)
      await page.locator('canvas[data-ready]').waitFor()
      await page.waitForLoadState('networkidle')
      await page.screenshot({
        clip: { height: 315, width: 600, x: 0, y: 0 },
        path: join(__dirname, `../assets/social/coronabingo-${language}.jpg`),
        quality: 92,
        // Leaves out the development button of Next.js and the scrollbar's place.
        style:
          'nextjs-portal { display: none } html { scrollbar-gutter: auto !important }',
        type: 'jpeg',
      })
    }
  } finally {
    await browser.close()
  }
}

take().catch(error => {
  console.error(error)
  process.exitCode = 1
})
