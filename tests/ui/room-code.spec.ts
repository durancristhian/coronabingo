import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { testPlayerNames } from './room-setup'

async function openPlayerLink(page: Page, name: string) {
  const row = page.getByTestId('player-row').filter({ hasText: name })

  await row.getByRole('button', { name: 'Jugar', exact: true }).click()
}

async function openCards(page: Page, name: string) {
  await openPlayerLink(page, name)

  await expect(
    page.getByRole('heading', { name: new RegExp(`Hola ${name},`) }),
  ).toBeVisible()
}

function codeChoices(page: Page) {
  return page
    .getByText('Elige los 3 emojis del código de la sala, en orden.')
    .locator('xpath=following-sibling::div[1]')
}

async function selectCode(page: Page, code: string[]) {
  for (const emoji of code) {
    await codeChoices(page)
      .getByRole('img', { name: emoji, exact: true })
      .click()
  }
}

test('the host room code protects each game while players enter normally', async ({
  page: host,
  playerPage: player,
}) => {
  await test.step(
    'Create a room and enable the host code from setup',
    async () => {
      await host.goto('/')
      await host
        .getByRole('textbox', { name: 'Nombre de la sala *', exact: true })
        .fill('Sala con código')
      await host
        .getByRole('button', { name: 'Crear sala', exact: true })
        .click()
      await expect(
        host.getByRole('heading', { name: 'Preparar sala' }),
      ).toBeVisible()

      for (const name of Object.values(testPlayerNames)) {
        await host
          .getByRole('textbox', { name: 'Nombre *', exact: true })
          .fill(name)
        await host.getByRole('button', { name: 'Agregar persona' }).click()
      }
      await host
        .getByRole('combobox', { name: 'Dirige el juego', exact: true })
        .selectOption({ label: testPlayerNames.host })

      await host.locator('#room-title').click({ clickCount: 7 })
      await host
        .getByRole('checkbox', {
          name: 'Proteger a quien dirige con el código',
        })
        .check()
    },
  )

  const roomCode = await test.step(
    'Read the generated code from the setup UI',
    async () => {
      const emojis = host
        .getByText('Código de acceso a la sala')
        .locator('xpath=following-sibling::div[1]//img')
      // External traffic is blocked, so these load only from the app itself.
      await expect
        .poll(
          () =>
            emojis.evaluateAll(images =>
              images.every(
                image =>
                  (image as HTMLImageElement).complete &&
                  (image as HTMLImageElement).naturalWidth > 0,
              ),
            ),
          { message: 'The room code emojis load from the app' },
        )
        .toBe(true)
      const code = await emojis.evaluateAll(images =>
        images.map(image => image.getAttribute('alt')),
      )

      expect(code, 'The setup UI shows a three-emoji room code').toHaveLength(3)
      expect(code.every((emoji): emoji is string => Boolean(emoji))).toBe(true)

      return code.filter((emoji): emoji is string => Boolean(emoji))
    },
  )

  await host
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(
    host.getByRole('heading', { name: 'Información de la sala' }),
  ).toBeVisible()
  const lobbyURL = host.url()

  await test.step('A player enters their cards without a code', async () => {
    await player.goto(lobbyURL)
    await openCards(player, testPlayerNames.player)
    await expect(
      player.getByText('Elige los 3 emojis del código de la sala, en orden.'),
    ).toHaveCount(0)
  })

  await test.step(
    'The host can retry after a rejected code and enter with the displayed one',
    async () => {
      await openPlayerLink(host, testPlayerNames.host)
      await expect(
        host.getByText('Elige los 3 emojis del código de la sala, en orden.'),
      ).toBeVisible()
      await expect(host.locator('#feedback-text')).toHaveCount(0)

      const wrongCode = (
        await codeChoices(host)
          .locator('img')
          .evaluateAll(emojis =>
            emojis
              .map(emoji => emoji.getAttribute('alt'))
              .filter((emoji): emoji is string => Boolean(emoji)),
          )
      )
        .filter(emoji => !roomCode.includes(emoji))
        .slice(0, 3)
      expect(
        wrongCode,
        'The code selector offers a different sequence',
      ).toHaveLength(3)

      await selectCode(host, wrongCode)
      await host.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await expect(
        host.getByText('Código incorrecto. Revisa los emojis y su orden.'),
      ).toBeVisible()
      await expect(
        host.getByText('Elige los 3 emojis del código de la sala, en orden.'),
      ).toBeVisible()

      await selectCode(host, wrongCode)
      await selectCode(host, roomCode)
      await host.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await expect(
        host.getByRole('button', { name: 'Próximo número' }),
      ).toBeVisible()
      await expect(host.getByTestId('bingo-card')).toHaveCount(2)
    },
  )

  await test.step(
    'A second host context grants access for the current game',
    async () => {
      await player.goto(lobbyURL)
      await openPlayerLink(player, testPlayerNames.host)
      await selectCode(player, roomCode)
      await player
        .getByRole('button', { name: 'Ingresar', exact: true })
        .click()
      await expect(player.getByTestId('bingo-card')).toHaveCount(2)
    },
  )

  await test.step(
    'Restarting and starting again requires the host code again',
    async () => {
      await host.locator('#reboot-game:visible').click()
      await host
        .getByRole('dialog')
        .getByRole('button', { name: 'Reiniciar partida' })
        .click()
      await expect(
        host.getByRole('heading', { name: 'Preparar sala' }),
      ).toBeVisible()
      await expect(
        player.getByText('Están preparando la sala. Espera un momento...'),
      ).toBeVisible()

      await host
        .getByRole('button', { name: 'Empezar partida', exact: true })
        .click()
      await expect(
        host.getByRole('heading', { name: 'Información de la sala' }),
      ).toBeVisible()
      await expect(
        player.getByText('Elige los 3 emojis del código de la sala, en orden.'),
      ).toBeVisible()
      await expect(player.getByTestId('bingo-card')).toHaveCount(0)
      await openPlayerLink(host, testPlayerNames.host)
      await expect(
        host.getByText('Elige los 3 emojis del código de la sala, en orden.'),
      ).toBeVisible()
      await expect(host.getByTestId('bingo-card')).toHaveCount(0)
    },
  )
})
