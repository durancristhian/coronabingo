import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import {
  createReadyRoom,
  newGameNotice,
  openCards,
  replayGame,
  restartGame,
  setRoomField,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

test('a player keeps the optimized empty-cell background after reload', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Fondo personal')
  const lobbyUrl = host.url()
  const roomId = new URL(lobbyUrl).pathname
    .split('/')
    .filter(Boolean)
    .pop()
  await player.goto(lobbyUrl)
  await openCards(player, testPlayerNames.player)

  const expectedCardOpenedEvent = {
    eventName: 'player_card_opened',
    eventParams: {
      background_key: 'yellow',
      background_source: 'preset',
      play_number: 1,
      schema_version: 'v1',
      ui_language: 'es',
    },
  }
  await expect
    .poll(() => readAnalyticsEvents(player, 'player_card_opened'))
    .toEqual([expectedCardOpenedEvent])

  const playerId = new URL(player.url()).pathname.split('/').pop()
  await player.evaluate(id => {
    localStorage.setItem(
      'backgroundCell',
      JSON.stringify({
        [id as string]: { type: 'img', value: 'coronavirus.gif' },
      }),
    )
  }, playerId)
  const optimizedAsset = player.waitForResponse(response =>
    response.url().endsWith('/background-cells/coronavirus.28e4692f.webp'),
  )
  await player.reload()
  const assetResponse = await optimizedAsset
  expect(assetResponse.status()).toBe(200)
  expect(assetResponse.headers()['content-type']).toBe('image/webp')
  await expect(
    player
      .getByTestId('bingo-card')
      .locator('[style*="coronavirus.28e4692f.webp"]'),
  ).toHaveCount(24)
  await expect
    .poll(() => readAnalyticsEvents(player, 'player_card_opened'))
    .toEqual([expectedCardOpenedEvent])
  await expect
    .poll(() =>
      player.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('backgroundCell') || '{}')

        return Object.values(saved)[0]
      }),
    )
    .toEqual({ type: 'img', value: 'coronavirus.gif' })

  await player.locator('#configure-empty-cells:visible').click()
  const coronavirusOption = player
    .getByRole('dialog', { name: 'Fondo de las celdas vacías' })
    .getByRole('button', { name: 'COVID-19', exact: true })
  await expect(
    coronavirusOption.locator('[style*="coronavirus.28e4692f.webp"]'),
  ).toHaveCount(1)
  await expect(coronavirusOption).toHaveClass(/bg-green-200/)

  const blueOption = player
    .getByRole('dialog', { name: 'Fondo de las celdas vacías' })
    .getByRole('button', { name: 'Azul', exact: true })
  await blueOption.click()
  await blueOption.click()

  const privateBackgroundUrl = 'https://private.example/background.png'
  await player.locator('#background').fill(privateBackgroundUrl)
  await player.locator('#background').press('Tab')

  await player.evaluate(() => localStorage.removeItem('backgroundCell'))
  await coronavirusOption.click()
  await expect
    .poll(() =>
      player.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('backgroundCell') || '{}')

        return Object.values(saved)[0]
      }),
    )
    .toEqual({ type: 'img', value: 'coronavirus.gif' })

  await expect
    .poll(() => readAnalyticsEvents(player, 'background_selected'))
    .toEqual([
      {
        eventName: 'background_selected',
        eventParams: {
          background_key: 'blue',
          background_source: 'preset',
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
      {
        eventName: 'background_selected',
        eventParams: {
          background_key: 'custom_url',
          background_source: 'custom_url',
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
      {
        eventName: 'background_selected',
        eventParams: {
          background_key: 'covid_19',
          background_source: 'preset',
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
    ])

  await player.reload()
  await expect(
    player
      .getByTestId('bingo-card')
      .locator('[style*="coronavirus.28e4692f.webp"]'),
  ).toHaveCount(24)

  const analyticsPayload = JSON.stringify(await readAnalyticsEvents(player))
  expect(analyticsPayload).not.toContain(privateBackgroundUrl)
  expect(analyticsPayload).not.toContain(playerId)
  expect(analyticsPayload).not.toContain(roomId)
})

test('an English mobile player records the observed and selected background', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Fondos móviles en inglés')
  const lobbyUrl = new URL(host.url())
  lobbyUrl.pathname = `/en${lobbyUrl.pathname}`

  await player.setViewportSize({ width: 390, height: 844 })
  await player.goto(lobbyUrl.toString())
  await openCards(player, testPlayerNames.player, 'Play')

  await player.locator('#configure-empty-cells:visible').click()
  const backgrounds = player.getByRole('dialog', {
    name: 'Empty cell background',
  })
  await expect(backgrounds).toBeVisible()
  await backgrounds.getByRole('button', { name: 'Green', exact: true }).click()

  await expect
    .poll(async () => await readAnalyticsEvents(player))
    .toEqual([
      {
        eventName: 'player_card_opened',
        eventParams: {
          background_key: 'yellow',
          background_source: 'preset',
          play_number: 1,
          schema_version: 'v1',
          ui_language: 'en',
        },
      },
      {
        eventName: 'background_selected',
        eventParams: {
          background_key: 'green',
          background_source: 'preset',
          schema_version: 'v1',
          ui_language: 'en',
        },
      },
    ])
})

test('a host celebration reaches another player context', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Herramientas del host')
  const lobbyURL = host.url()

  await player.goto(lobbyURL)
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)

  const show = host.getByRole('button', { name: 'Mostrar confeti' })
  await show.evaluate(button => {
    const confetti = button as HTMLButtonElement
    confetti.click()
    confetti.click()
  })
  await expect(player.locator('.confetti-base')).toHaveCount(20)
  await expect(host.locator('.confetti-base')).toHaveCount(20)

  await host.getByRole('button', { name: 'Ocultar confeti' }).click()
  await expect(player.locator('.confetti-base')).toHaveCount(0)
  await show.click()
  await expect(player.locator('.confetti-base')).toHaveCount(20)

  await expect
    .poll(() => readAnalyticsEvents(host, 'celebration_used'))
    .toEqual(
      ['yes', 'no'].map(first_use_in_play => ({
        eventName: 'celebration_used',
        eventParams: {
          celebration_type: 'confetti',
          first_use_in_play,
          play_number: 1,
          schema_version: 'v1',
          ui_language: 'es',
        },
      })),
    )

  const eventPayload = JSON.stringify(await readAnalyticsEvents(host))
  const roomId = new URL(lobbyURL).pathname
    .split('/')
    .filter(Boolean)
    .pop()
  expect(eventPayload).not.toContain(roomId)
})

// Earlier releases saved these fields, and a tab still open on one can do so.
test('a room that kept a sound of an earlier release plays without it', async ({
  page: host,
  playerPage: player,
}) => {
  const problems: string[] = []
  for (const page of [host, player]) {
    page.on('pageerror', error => problems.push(error.message))
    page.on('request', request => {
      if (request.url().includes('/sounds/')) problems.push(request.url())
    })
  }
  await createReadyRoom(host, 'Sala con sonido')
  const lobbyURL = host.url()
  await setRoomField(host, 'soundCommandId', { stringValue: 'earlier' })
  await setRoomField(host, 'soundToPlay', {
    stringValue: '/sounds/windows/windows-error.mp3',
  })

  await player.goto(lobbyURL)
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)
  await host
    .locator('#ticket-numbers:visible')
    .getByRole('button', { name: '7', exact: true })
    .click()
  await expect(player.getByTestId('called-number')).toHaveText(['7'])

  await replayGame(host)
  await expect(player.getByText(newGameNotice)).toBeVisible()
  await restartGame(host)
  await startReadyRoom(host)
  await expect(player.getByTestId('bingo-card')).toHaveCount(2)
  expect(problems).toEqual([])
})

test('backgrounds and cursors stay in the browser for a week', async ({
  request,
}) => {
  const week = 'public, max-age=604800'
  for (const [path, cacheControl] of [
    ['/background-cells/kun-aguero.jpg', week],
    ['/cursor/poroto-md.png', week],
    [
      '/background-cells/coronavirus.28e4692f.webp',
      'public, max-age=31536000, immutable',
    ],
  ]) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    expect(response.headers()['cache-control'], path).toBe(cacheControl)
  }

  const missing = await request.get('/background-cells/missing.jpg')
  expect(missing.status()).toBe(404)
  expect(missing.headers()['cache-control']).not.toContain('max-age=604800')
})
