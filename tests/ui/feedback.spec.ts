import { Page } from '@playwright/test'
import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import {
  configureRoom,
  createReadyRoom,
  createRoom,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

const field = (page: Page) =>
  page.getByRole('textbox', { name: '¿Qué cambiarías de Coronabingo?' })

async function restart(host: Page) {
  await host.getByRole('button', { name: 'Reiniciar partida' }).click()
  await host.locator('#confirm').click()
  await expect(
    host.getByRole('heading', { name: 'Preparar sala' }),
  ).toBeVisible()
}

async function openCards(page: Page, name: string) {
  await page
    .getByTestId('player-row')
    .filter({ hasText: name })
    .getByRole('button', { name: 'Jugar', exact: true })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

test('a comment started during the wait survives the game start and is sent @mobile', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Sala con comentarios')
  await player.goto(host.url())
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)
  await restart(host)

  await test.step('The start returns the writer to the field', async () => {
    await expect(player.getByText('Están preparando la sala.')).toBeVisible()
    const privacy = player.waitForEvent('popup')
    await player
      .getByRole('link', { name: 'Cómo usamos tu comentario' })
      .click()
    await expect(
      (await privacy).getByText('Dejar un comentario en una sala es opcional'),
    ).toBeVisible()
    await field(player).fill('Me gustaría')
    await field(player).blur()
    await startReadyRoom(host)
    await expect(player.getByTestId('bingo-card')).toHaveCount(2)
    await expect(field(player)).toBeFocused()
    await expect(field(player)).toBeInViewport({ ratio: 1 })
    await player.keyboard.type(' jugar más')
    await expect(field(player)).toHaveValue('Me gustaría jugar más')
  })

  await test.step('The writer can go to the game', async () => {
    await player.getByRole('button', { name: 'Ir al juego' }).click()
    await expect(player.getByTestId('bingo-card').first()).toBeInViewport()
    await expect(
      player.getByRole('button', { name: 'Ir al juego' }),
    ).toHaveCount(0)
  })

  await test.step(
    'A failure keeps the comment, also after a reload',
    async () => {
      await player.route('**/api/feedback', route =>
        route.fulfill({ status: 502 }),
      )
      await player.getByRole('button', { name: 'Enviar', exact: true }).click()
      await expect(player.getByText('No pudimos enviarlo.')).toBeVisible()
      await player.reload()
      await expect(field(player)).toHaveValue('Me gustaría jugar más')
      await player.unroute('**/api/feedback')
    },
  )

  await test.step('A confirmed delivery clears it', async () => {
    const request = player.waitForRequest('**/api/feedback')
    await player.getByRole('button', { name: 'Enviar', exact: true }).click()
    expect((await request).postDataJSON()).toEqual({
      text: 'Me gustaría jugar más',
    })
    await expect(player.getByText('Tu comentario ya llegó.')).toBeVisible()
    await expect(field(player)).toHaveValue('')
    const events = (await readAnalyticsEvents(player)).filter(
      event => event.eventName === 'feedback_submitted',
    )
    expect(events.map(event => event.eventParams)).toEqual(
      ['failed', 'sent'].map(result => ({
        result,
        schema_version: 'v1',
        ui_language: 'es',
      })),
    )
    await player.reload()
    await expect(field(player)).toHaveValue('')
  })
})

test('a host writing during setup continues in the room', async ({ page }) => {
  await page.goto('/')
  await expect(field(page)).toHaveCount(0)
  await page
    .getByRole('textbox', { name: 'Nombre de la sala *', exact: true })
    .fill('Sala nueva')
  await page.getByRole('button', { name: 'Crear sala', exact: true }).click()
  await configureRoom(page)
  await field(page).fill('Preparar la sala')
  await startReadyRoom(page)
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toBeInViewport({ ratio: 1 })
  await expect(field(page)).toHaveValue('Preparar la sala')

  // Opening the cards afterwards is the person's choice: do not pull them back.
  await openCards(page, testPlayerNames.host)
  await expect(field(page)).not.toBeFocused()
  await expect(field(page)).toHaveValue('Preparar la sala')
})

test('the field waits for each screen to load unless someone is writing', async ({
  page,
}) => {
  await createReadyRoom(page, 'Sala que carga')
  await page.evaluate(() => {
    const check = () => {
      const loading = document.querySelector('.cb-loading')?.textContent
      if (
        loading === 'Cargando...' &&
        document.querySelector('#feedback-text')
      ) {
        document.body.dataset.fieldWhileLoading = location.pathname
      }
      requestAnimationFrame(check)
    }
    check()
  })
  await openCards(page, testPlayerNames.player)
  await page.goBack()
  await openCards(page, testPlayerNames.host)
  await expect(field(page)).toBeVisible()
  await restart(page)
  await expect(field(page)).toBeVisible()
  await expect(page.locator('body')).not.toHaveAttribute(
    'data-field-while-loading',
  )

  await startReadyRoom(page)
  await openCards(page, testPlayerNames.host)
  await field(page).fill('Quiero juegos')
  for (let i = 0; i < 'juegos'.length; i++) {
    await field(page).press('ArrowLeft')
  }
  await page.goBack()
  await expect(page.getByTestId('player-row')).toHaveCount(2)
  await expect(field(page)).toBeFocused()
  await page.keyboard.type('más ')
  await expect(field(page)).toHaveValue('Quiero más juegos')
})

test('returning to the homepage from a room hides the field', async ({
  page,
}) => {
  await createRoom(page, 'Sala breve')
  await expect(field(page)).toBeVisible()
  await page.goBack()
  await expect(
    page.getByRole('button', { name: 'Crear sala', exact: true }),
  ).toBeVisible()
  await expect(field(page)).toHaveCount(0)
})

test('a host who erased the comment is not taken to the field', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('textbox', { name: 'Nombre de la sala *', exact: true })
    .fill('Sala sin comentario')
  await page.getByRole('button', { name: 'Crear sala', exact: true }).click()
  await configureRoom(page)
  await field(page).fill('Nada')
  await field(page).fill('')
  await startReadyRoom(page)
  await expect(page.getByTestId('player-row').first()).toBeVisible()
  await page.waitForTimeout(500)
  await expect(field(page)).not.toBeFocused()
  await expect(page.getByRole('button', { name: 'Ir al juego' })).toHaveCount(0)
})
