import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { configureRoom, createReadyRoom, testPlayerNames } from './room-setup'

test.skip(
  process.env.UI_TEST_MODE === 'development',
  'Next.js only prefetches in compiled builds',
)

/** Next.js adds this script once the code of the screen has arrived. */
const screenCode = (page: Page, file: string) =>
  page.locator(`script[src*="/${encodeURIComponent(file)}-"]`)

const openCard = (page: Page) =>
  page
    .getByTestId('player-row')
    .filter({ hasText: testPlayerNames.player })
    .getByRole('button', { name: /^Jugar/ })
    .click()

const countPageLoads = (page: Page) => {
  const loads = { count: 0 }
  page.on('request', request => {
    if (request.isNavigationRequest()) loads.count += 1
  })
  return loads
}

test('has the code of the next screen before someone opens it', async ({
  page,
}) => {
  const scripts: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })

  await page.goto('/')
  await page
    .getByRole('textbox', { name: 'Nombre de la sala *', exact: true })
    .fill('Código a tiempo')
  await expect(page.locator('script[src*="/admin-"]')).toHaveCount(1)
  scripts.length = 0
  await page.getByRole('button', { name: 'Crear sala', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Preparar sala' }),
  ).toBeVisible()
  await expect(screenCode(page, '[roomId]')).toHaveCount(1)
  // Only the list, which comes next, was still missing.
  expect(scripts.filter(url => !url.includes('%5BroomId%5D-'))).toEqual([])

  await configureRoom(page)
  scripts.length = 0
  await page
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(page.getByTestId('player-row')).toHaveCount(2)
  await expect(screenCode(page, '[playerId]')).toHaveCount(1)
  expect(scripts.filter(url => url.includes('%5BroomId%5D-'))).toEqual([])

  scripts.length = 0
  await openCard(page)
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
  expect(scripts).toEqual([])
})

test('opens the cards without reloading after their early download failed', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  let failing = true
  let failures = 0
  await page.route(
    url => url.pathname.includes('playerId'),
    route => {
      if (!failing) return route.fallback()
      failures += 1
      return route.abort()
    },
  )

  await createReadyRoom(page, 'Descarga fallida')
  await expect.poll(() => failures).toBe(1)
  // Updating the list must not try again: Next.js would remember that failure.
  await page.locator('#player-search').fill('Bruno')
  await expect(page.getByTestId('player-row')).toHaveCount(1)
  failing = false
  const loads = countPageLoads(page)

  await openCard(page)
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
  expect(loads.count).toBe(0)
  expect(failures).toBe(1)
  expect(errors).toEqual([])
})

test('leaves the download for the tap in browsers that cannot store it', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const { supports } = DOMTokenList.prototype
    DOMTokenList.prototype.supports = function(token) {
      return token !== 'prefetch' && supports.call(this, token)
    }
  })
  await createReadyRoom(page, 'Sin descarga previa')
  let requests = 0
  page.on('request', request => {
    if (request.url().includes('playerId')) requests += 1
  })
  await page.reload()
  await expect(page.getByTestId('player-row')).toHaveCount(2)
  // Allow time for an unwanted download.
  await page.waitForTimeout(1500)
  expect(requests).toBe(0)
  const loads = countPageLoads(page)

  await openCard(page)
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
  expect(loads.count).toBe(0)
})
