import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  createReadyRoom,
  openCards,
  setRoomField,
  testPlayerNames,
} from './room-setup'

// Next announces each page in another alert.
const crash = (page: Page) => page.getByRole('main').getByRole('alert')

test('a crash during a game keeps the room and the marks', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Falla en la partida')
  await player.goto(host.url())
  await openCards(player, testPlayerNames.player)
  const number = player
    .getByTestId('bingo-card')
    .first()
    .getByRole('button')
    .first()
  await number.click()

  // No released code saves this: it makes the screen throw while it renders.
  await setRoomField(host, 'selectedNumbers', { integerValue: '7' })
  await expect(crash(player)).toContainText('siguen guardados')
  await expect(player).toHaveTitle('Algo salió mal | Coronabingo')

  // With the cause still there, it shows again instead of an empty page.
  await player.getByRole('button', { name: 'Recargar' }).click()
  await expect(crash(player)).toContainText('siguen guardados')

  await player.goBack()
  await expect(player.getByTestId('player-row')).toHaveCount(2)

  await setRoomField(host, 'selectedNumbers', { arrayValue: { values: [] } })
  // Written later, so once it shows, the repaired room has arrived too.
  await setRoomField(host, 'name', { stringValue: 'Sala arreglada' })
  await expect(
    player.getByRole('heading', { name: 'Sala arreglada' }),
  ).toBeVisible()
  await openCards(player, testPlayerNames.player)
  await expect(number).toHaveAttribute('aria-pressed', 'true')
})

test('a page whose code does not start keeps our screen', async ({ page }) => {
  test.skip(
    process.env.UI_TEST_MODE === 'development',
    'Development shows its own overlay',
  )
  let broken = 0
  await page.route(/\/chunks\/pages\/index-[^/]+\.js$/, async route => {
    const response = await route.fetch()
    const code = await response.text()
    const body = code.replace(
      /function\(\)\{return \w+\(\d+\)\}/,
      'function(){throw new Error("Synthetic start failure")}',
    )
    if (body !== code) broken += 1
    await route.fulfill({ body, response })
  })

  const reported: string[] = []
  page.on('console', message => {
    if (message.type() === 'error') reported.push(message.text())
  })
  await page.goto('/en', { waitUntil: 'networkidle' })

  expect(broken).toBeGreaterThan(0)
  await expect(crash(page)).toContainText('Try reloading the page')
  // Its second attempt ends in the default screen of Next.js.
  expect(
    reported.filter(text => text.includes('client-side exception')),
  ).toHaveLength(1)
  await page.unrouteAll()
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByRole('button', { name: 'Create room' })).toBeVisible()
})

for (const [address, text] of [
  ['/room/%E0%A4%A', 'Intenta recargar la página'],
  ['/en/500', 'Try reloading the page'],
]) {
  test(`the server answers ${address} with our screen`, async ({ page }) => {
    test.skip(
      process.env.UI_TEST_MODE === 'development',
      'Development shows its own overlay',
    )
    await page.goto(address)
    await expect(crash(page)).toContainText(text)
  })
}
