import { Page } from '@playwright/test'
import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import {
  configureRoom,
  createRoom,
  newGameNotice,
  replayGame,
  restartGame,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

async function openPlayerLink(page: Page, name: string) {
  const row = page.getByTestId('player-row').filter({ hasText: name })

  await row.getByRole('button', { name: /^Jugar/ }).click()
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

test('the host enters the room code once and players never do', async ({
  page: host,
  playerPage: player,
}) => {
  await test.step(
    'Create a room and enable the host code from setup',
    async () => {
      await createRoom(host, 'Sala con código')
      await configureRoom(host, { useOnlineCaller: true })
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

  await startReadyRoom(host)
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

      await selectCode(host, wrongCode)
      await selectCode(host, roomCode)
      await host.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await expect(
        host.getByRole('button', { name: 'Próximo número' }),
      ).toBeVisible()
      await expect(host.getByTestId('bingo-card')).toHaveCount(2)
      expect(await readAnalyticsEvents(host, 'room_code_submitted')).toEqual(
        ['wrong', 'correct'].map(result => ({
          eventName: 'room_code_submitted',
          eventParams: { result, schema_version: 'v1', ui_language: 'es' },
        })),
      )
    },
  )

  await test.step(
    'Another device of the host has to enter it too',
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
    'Neither another game nor going through setup asks for it again',
    async () => {
      const codeTitle = 'Elige los 3 emojis del código de la sala, en orden.'
      // Asking for it even for an instant would hide the cage.
      for (const page of [host, player]) {
        await page.evaluate(title => {
          const asked = () => document.body.innerText.includes(title)
          new MutationObserver(() => {
            if (asked()) document.body.dataset.askedForCode = 'yes'
          }).observe(document.body, { childList: true, subtree: true })
        }, codeTitle)
      }
      await replayGame(host)
      for (const page of [host, player]) {
        await expect(page.getByText(newGameNotice)).toBeVisible()
        await expect(page.getByTestId('bingo-card')).toHaveCount(2)
      }

      await restartGame(host)
      await expect(
        player.getByText('Están preparando la sala. Espera un momento...'),
      ).toBeVisible()
      await startReadyRoom(host)
      await expect(player.getByTestId('bingo-card')).toHaveCount(2)
      await openCards(host, testPlayerNames.host)
      await expect(host.getByTestId('bingo-card')).toHaveCount(2)
      for (const page of [host, player]) {
        await expect(page.locator('body')).not.toHaveAttribute(
          'data-asked-for-code',
        )
      }

      await player.reload()
      await expect(player.getByText(codeTitle)).toBeVisible()
    },
  )
})
