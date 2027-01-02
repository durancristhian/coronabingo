import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { readAnalyticsEvents } from './analytics'
import {
  addPlayer,
  configureRoom,
  createReadyRoom,
  createRoom,
  expectAssignedCards,
  openAssignedCards,
  restartFromSetup,
  testPlayerNames,
} from './room-setup'

const names = {
  ...testPlayerNames,
  replacement: 'Carla nueva anfitriona',
}
const emptyDraw = 'No salieron números todavía.'

async function drawAndObserve(host: Page, player: Page) {
  await host.getByRole('button', { name: 'Próximo número' }).click()
  const hostNumbers = host.getByTestId('called-number')
  await expect(hostNumbers).toHaveCount(1)
  await expect(hostNumbers.first()).toHaveText(/^(?:[1-9]|[1-8][0-9]|90)$/)
  const drawn = await hostNumbers.first().innerText()
  await expect(player.getByTestId('called-number')).toHaveText([drawn])
  await expect(player.getByTestId('called-number')).toBeVisible()
}

async function navigateWithNextRouter(page: Page, url: string) {
  const pathname = new URL(url).pathname

  await page.evaluate(path => {
    const nextWindow = window as typeof window & {
      next: { router: { push: (href: string) => Promise<boolean> } }
    }

    return nextWindow.next.router.push(path)
  }, pathname)
}

test('host and player create, play, reload and restart a room', async ({
  page: host,
  playerPage: player,
}) => {
  let lobbyURL = ''
  let hostURL = ''
  let hostTicketIds: string[] = []
  let playerURL = ''
  let playerTicketIds: string[] = []
  await test.step(
    'Create and configure a room with two participants',
    async () => {
      await createRoom(host, 'Sala de regresión')
      await configureRoom(host, { useOnlineCaller: true })
      const start = host.getByRole('button', {
        name: 'Empezar partida',
        exact: true,
      })
      // A scripted click does not wait for everyone to be saved.
      await expect(start).toBeEnabled()
      await start.evaluate(button => {
        const submit = button as HTMLButtonElement
        submit.click()
        submit.click()
      })
      await expect(
        host.getByRole('heading', { name: 'Información de la sala' }),
      ).toBeVisible()
      await expect(host.getByTestId('player-row')).toHaveCount(2)
      lobbyURL = host.url()

      const events = await readAnalyticsEvents(host)
      expect(events).toEqual([
        {
          eventName: 'room_created',
          eventParams: {
            room_created_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            schema_version: 'v1',
            ui_language: 'es',
          },
        },
        {
          eventName: 'room_started',
          eventParams: {
            number_meanings: 'shown',
            play_kind: 'first_play',
            play_number: 1,
            player_count: 2,
            prize_claims: 'on',
            room_created_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            schema_version: 'v1',
            spinner_mode: 'online',
            ui_language: 'es',
          },
        },
      ])
      expect(events[1].eventParams.room_created_date).toBe(
        events[0].eventParams.room_created_date,
      )
      const privateValues = JSON.stringify(events)
      const roomId = new URL(lobbyURL).pathname
        .split('/')
        .filter(Boolean)
        .pop()
      expect(privateValues).not.toContain('Sala de regresión')
      expect(privateValues).not.toContain(names.host)
      expect(privateValues).not.toContain(names.player)
      expect(privateValues).not.toContain(roomId)
    },
  )

  await test.step(
    'Each participant opens their assigned cards in an isolated context',
    async () => {
      await player.goto(lobbyURL)
      playerTicketIds = await openAssignedCards(player, names.player)
      playerURL = player.url()
      hostTicketIds = await openAssignedCards(host, names.host)
      hostURL = host.url()
      await expect(
        host.getByRole('button', { name: 'Próximo número' }),
      ).toBeVisible()
      await expect(
        player.getByRole('button', { name: 'Próximo número' }),
      ).toHaveCount(0)
      await expect(player.locator('#reboot-game')).toHaveCount(0)
      await expect(host.getByText(emptyDraw)).toBeVisible()
      await expect(player.getByText(emptyDraw)).toBeVisible()
    },
  )

  await test.step(
    'Browser history restores the lobby and the same assigned cards',
    async () => {
      await host.goBack()
      await expect(
        host.getByRole('heading', { name: 'Información de la sala' }),
      ).toBeVisible()
      await expect(host.getByTestId('player-row')).toHaveCount(2)

      await host.goForward()
      await expectAssignedCards(host, names.host, hostTicketIds)
      await expect(
        host.getByRole('button', { name: 'Próximo número' }),
      ).toBeVisible()
    },
  )

  await test.step('Direct entry shows the same assigned cards', async () => {
    await player.goto(playerURL)
    await expectAssignedCards(player, names.player, playerTicketIds)
    await host.goto(hostURL)
    await expectAssignedCards(host, names.host, hostTicketIds)
  })

  await test.step(
    'A host draw synchronizes without reloading the player',
    async () => {
      await drawAndObserve(host, player)
    },
  )

  await test.step(
    'An actual card number and both cards survive reload',
    async () => {
      const cards = player.getByTestId('bingo-card')
      const cardText = await cards.allTextContents()
      const number = cards
        .first()
        .getByRole('button')
        .first()
      const value = (await number.innerText()).trim()
      await number.click()
      await expect(number).toHaveAttribute('aria-pressed', 'true')
      await player.reload()
      await expect(cards).toHaveText(cardText)
      await expect(
        cards.first().getByRole('button', { name: value, exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
      await host.reload()
      await expectAssignedCards(host, names.host, hostTicketIds)
      await expect.poll(() => readAnalyticsEvents(host)).toHaveLength(4)
    },
  )

  await test.step(
    'Restart returns the host to setup and the player to waiting',
    async () => {
      await host.locator('#reboot-game:visible').click()
      await host
        .getByRole('dialog')
        .getByRole('button', { name: 'Cambiar personas u opciones' })
        .evaluate(button => {
          const confirm = button as HTMLButtonElement
          confirm.click()
          confirm.click()
        })
      await expect(
        host.getByRole('heading', { name: 'Preparar sala' }),
      ).toBeVisible()
      await expect(
        player.getByText('Están preparando la sala. Espera un momento...'),
      ).toBeVisible()
      await expect(player.getByTestId('bingo-card')).toHaveCount(0)

      const events = await readAnalyticsEvents(host)
      expect(events.map(event => event.eventName)).toEqual([
        'room_created',
        'room_started',
        'player_card_opened',
        'bingo_cage_result',
        'room_restarted',
      ])
      expect(events[4].eventParams).toEqual({
        first_restart: 'yes',
        replay_path: 'room_setup',
        restart_number: 1,
        room_created_date: events[0].eventParams.room_created_date,
        schema_version: 'v1',
        ui_language: 'es',
      })
    },
  )

  await test.step(
    'Room setup replaces a player and changes the host before the next game',
    async () => {
      const removedPlayer = host
        .locator('#players-list .cb-player-row')
        .filter({ hasText: names.player })
      await removedPlayer.getByRole('button', { name: /^Eliminar a/ }).click()
      await expect(
        host.locator('#players-list').getByText(names.player, { exact: true }),
      ).toHaveCount(0)
      await addPlayer(host, names.replacement)
      await host
        .getByRole('combobox', { name: 'Dirige el juego', exact: true })
        .selectOption({ label: names.replacement })
      await host
        .getByRole('checkbox', {
          name: 'Ocultar los significados de los números',
        })
        .check()
      const start = host.getByRole('button', {
        name: 'Empezar partida',
        exact: true,
      })
      // A scripted click does not wait for everyone to be saved.
      await expect(start).toBeEnabled()
      await start.evaluate(button => {
        const submit = button as HTMLButtonElement
        submit.click()
        submit.click()
      })
      await expect(
        host.getByRole('heading', { name: 'Información de la sala' }),
      ).toBeVisible()
      await expect(
        host.getByTestId('player-row').filter({ hasText: names.player }),
      ).toHaveCount(0)
      const reconfiguredLobbyURL = host.url()
      await openAssignedCards(host, names.host)
      await player.goto(reconfiguredLobbyURL)
      await openAssignedCards(player, names.replacement)
      await expect(
        host.getByRole('button', { name: 'Próximo número' }),
      ).toHaveCount(0)
      await expect(host.locator('#reboot-game')).toHaveCount(0)
      await expect(
        player.getByRole('button', { name: 'Próximo número' }),
      ).toBeVisible()
      await expect(player.locator('#reboot-game:visible')).toBeVisible()
      await expect(host.getByText(emptyDraw)).toBeVisible()
      await expect(player.getByText(emptyDraw)).toBeVisible()
      await expect(host.getByTestId('called-number')).toHaveCount(0)
      await expect(player.getByTestId('called-number')).toHaveCount(0)

      const events = await readAnalyticsEvents(host)
      expect(events.map(event => event.eventName)).toEqual([
        'room_created',
        'room_started',
        'player_card_opened',
        'bingo_cage_result',
        'room_restarted',
        'room_started',
        'player_card_opened',
      ])
      expect(events[5].eventParams).toEqual({
        number_meanings: 'hidden',
        play_kind: 'replay',
        play_number: 2,
        player_count: 2,
        prize_claims: 'on',
        replay_path: 'room_setup',
        room_created_date: events[0].eventParams.room_created_date,
        schema_version: 'v1',
        spinner_mode: 'online',
        ui_language: 'es',
      })
      await drawAndObserve(player, host)
    },
  )

  await test.step(
    'Changing rooms never exposes the previous room player list',
    async () => {
      const otherRoom = await host.context().newPage()
      await createRoom(otherRoom, 'Segunda sala')
      const otherRoomURL = otherRoom.url()
      await otherRoom.close()

      await navigateWithNextRouter(host, otherRoomURL)
      await expect(
        host.getByRole('heading', { name: 'Preparar sala' }),
      ).toBeVisible()
      await expect(host.getByText(names.host, { exact: true })).toHaveCount(0)

      await navigateWithNextRouter(host, lobbyURL)
      await expect(
        host.getByRole('heading', { name: 'Información de la sala' }),
      ).toBeVisible()
      await expect(host.getByTestId('player-row')).toHaveCount(2)

      await host.goBack()
      await expect(
        host.getByRole('heading', { name: 'Preparar sala' }),
      ).toBeVisible()
      await expect(host.getByText(names.host, { exact: true })).toHaveCount(0)
    },
  )

  await test.step(
    'Deleting a persisted player updates their open card view',
    async () => {
      await navigateWithNextRouter(host, `${lobbyURL}/admin`)
      await restartFromSetup(host)
      const playerRow = host
        .locator('#players-list .cb-player-row')
        .filter({ hasText: names.replacement })
      await expect(playerRow).toHaveCount(1)
      await playerRow.getByRole('button', { name: /^Eliminar a/ }).click()
      await expect(
        player.getByText(
          'No encontramos a esta persona en la sala. Revisa el link que usaste para entrar.',
        ),
      ).toBeVisible()
      await expect(player.getByTestId('bingo-card')).toHaveCount(0)
      await expect(
        host
          .locator('#players-list')
          .getByText(names.replacement, { exact: true }),
      ).toHaveCount(0)
    },
  )
})

test('the room link is copied or sent to each app, and counted', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await createReadyRoom(page, 'Sala para compartir')
  // The link keeps the language of who shares it.
  const link = page.url().replace('/room/', '/es/room/')
  const share = async (name: string) => {
    await page.getByRole('button', { name: 'Compartir link' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name })
      .click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  await share('Copiar')
  await expect(page.getByText('Copiado al portapapeles.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link)
  for (const [name, address] of [
    ['WhatsApp', `https://api.whatsapp.com/send?text=${link}`],
    ['Telegram', `https://t.me/share/url?url=${link}`],
  ]) {
    const opened = page.context().waitForEvent('request', request =>
      // The network isolation stops it there.
      request.url().startsWith(new URL(address).origin),
    )
    await share(name)
    expect((await opened).url()).toBe(address)
  }

  const events = await readAnalyticsEvents(page, 'room_shared')
  expect(events.map(({ eventParams }) => eventParams)).toEqual(
    ['copy', 'whatsapp', 'telegram'].map(method => ({
      page_type: 'room_lobby',
      schema_version: 'v1',
      share_method: method,
      ui_language: 'es',
    })),
  )
})
