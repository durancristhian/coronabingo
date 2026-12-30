import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { configureRoom, createReadyRoom, testPlayerNames } from './room-setup'

test.skip(
  process.env.UI_TEST_MODE === 'development',
  'Next.js only prefetches in compiled builds',
)

/** The script of a screen, already downloaded and in the page. */
const expectScreenCode = (page: Page, file: string) =>
  expect
    .poll(() =>
      page.evaluate(
        name =>
          performance
            .getEntriesByType('resource')
            .some(
              entry =>
                (entry as PerformanceResourceTiming).initiatorType ===
                  'script' && entry.name.includes(name),
            ),
        `/${encodeURIComponent(file)}-`,
      ),
    )
    .toBe(true)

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

test('has the code of the next screen before someone opens it @mobile', async ({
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
  await expectScreenCode(page, 'admin')
  scripts.length = 0
  await page.getByRole('button', { name: 'Crear sala', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Preparar sala' }),
  ).toBeVisible()
  await expectScreenCode(page, '[roomId]')
  // Only the list, which comes next, was still missing.
  expect(scripts.filter(url => !url.includes('%5BroomId%5D-'))).toEqual([])

  await configureRoom(page)
  scripts.length = 0
  await page
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(page.getByTestId('player-row')).toHaveCount(2)
  await expectScreenCode(page, '[playerId]')
  expect(scripts.filter(url => url.includes('%5BroomId%5D-'))).toEqual([])

  scripts.length = 0
  await openCard(page)
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
  expect(scripts).toEqual([])
})

test('opens the cards without reloading after their early download failed @mobile', async ({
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
