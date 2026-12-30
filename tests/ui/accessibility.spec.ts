import { expect, test } from './fixtures'
import { createReadyRoom, testPlayerNames } from './room-setup'

test('a player reaches every part of the game with the keyboard', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Sala con teclado')
  await player.goto(host.url())
  const play = player.getByRole('button', {
    name: `Jugar como ${testPlayerNames.player}`,
  })
  await expect(play).toHaveText('Jugar')
  await play.click()
  await expect(player.getByTestId('bingo-card')).toHaveCount(2)
  await expect(player.getByRole('group', { name: /^Cartón Nº/ })).toHaveCount(2)

  await player.evaluate(() => {
    window.scrollTo(0, 0)
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
  await player.keyboard.press('Tab')
  const skip = player.getByRole('link', { name: 'Saltar al contenido' })
  await expect(skip).toBeFocused()
  await player.keyboard.press('Enter')
  await expect(player.getByRole('main')).toBeFocused()
  expect(new URL(player.url()).hash).toBe('')

  const cell = player
    .getByTestId('bingo-card')
    .first()
    .getByRole('button')
    .first()
  await cell.focus()
  const scroll = await player.evaluate(() => window.scrollY)
  await player.keyboard.press('Space')
  await expect(cell).toHaveAttribute('aria-pressed', 'true')
  // Other keys do not mark, and none of them moves the page.
  await player.keyboard.press('k')
  await expect(cell).toHaveAttribute('aria-pressed', 'true')
  expect(await player.evaluate(() => window.scrollY)).toBe(scroll)
  await player.keyboard.press('Enter')
  await expect(cell).toHaveAttribute('aria-pressed', 'false')
})

test('each control shows a focus ring that stands out', async ({ page }) => {
  await page.goto('/')
  for (const control of [
    page.locator('.cb-brand'),
    page.locator('#language'),
    page.locator('main').getByRole('textbox'),
    page.locator('#watch-tutorial'),
  ]) {
    await control.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(control).toBeFocused()
    await expect(control).toHaveCSS('outline-style', 'solid')
    await expect(control).toHaveCSS('outline-width', '3px')
    await expect(control).toHaveCSS('outline-color', /oklch\(0\.491/)
  }
})

test('a click leaves no ring behind', async ({ page }) => {
  await page.goto('/')
  const question = page.locator('.cb-faq-question').nth(1)
  await question.click()
  await page.mouse.move(0, 0)
  await expect(question).toBeFocused()
  await expect(question).toHaveCSS('outline-style', 'none')
})

test.describe('before the page is ready', () => {
  test.use({ javaScriptEnabled: false })

  test('creating a room does not reload and lose the name', async ({
    page,
  }) => {
    await page.goto('/')
    const name = page.locator('#name')
    await name.fill('Sala')
    await name.press('Enter')
    await page.locator('#create-room').click()
    await expect(page).toHaveURL(/\/$/)
    await expect(name).toHaveValue('Sala')
  })
})

test('creating a room without a name says what is missing', async ({
  page,
}) => {
  await page.goto('/')
  const name = page.getByRole('textbox', { name: 'Nombre de la sala *' })
  const create = page.getByRole('button', { name: 'Crear sala' })
  await create.click()
  await expect(name).toBeFocused()
  await expect(name).toHaveAccessibleDescription(
    'Escribe un nombre para la sala.',
  )
  await name.fill('Sala')
  await expect(name).toHaveAccessibleDescription('')
  await expect(page).toHaveURL(/\/$/)
})

test('each page has one main heading', async ({ page }) => {
  for (const [path, heading] of [
    ['/', /./],
    ['/cartones-de-bingo-para-imprimir', /./],
    ['/privacy', /./],
  ] as const) {
    await page.goto(path)
    const main = page.getByRole('main')
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(heading)
  }
})
