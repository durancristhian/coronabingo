import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import { createReadyRoom, openCards, testPlayerNames } from './room-setup'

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
    response.url().includes('/background-cells/coronavirus.svg?v='),
  )
  await player.reload()
  const assetResponse = await optimizedAsset
  expect(assetResponse.status()).toBe(200)
  expect(assetResponse.headers()['content-type']).toBe('image/svg+xml')
  await expect(
    player.getByTestId('bingo-card').locator('.cb-background-coronavirus'),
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
    coronavirusOption.locator('.cb-background-coronavirus'),
  ).toHaveCount(1)
  await expect(coronavirusOption).toHaveClass(/bg-green-200/)

  const blueOption = player
    .getByRole('dialog', { name: 'Fondo de las celdas vacías' })
    .getByRole('button', { name: 'Azul', exact: true })
  await blueOption.click()
  await blueOption.click()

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
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
      {
        eventName: 'background_selected',
        eventParams: {
          background_key: 'covid_19',
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
    ])

  await player.reload()
  await expect(
    player.getByTestId('bingo-card').locator('.cb-background-coronavirus'),
  ).toHaveCount(24)

  const analyticsPayload = JSON.stringify(await readAnalyticsEvents(player))
  expect(analyticsPayload).not.toContain(playerId)
  expect(analyticsPayload).not.toContain(roomId)
})

test('the coronavirus picture stays still with reduced motion', async ({
  page,
}) => {
  await page.goto('/')
  await page.evaluate(() => {
    const cell = document.createElement('div')
    cell.className = 'cb-background-coronavirus'
    document.body.append(cell)
  })
  const moving = () =>
    page.evaluate(
      () =>
        document
          .querySelector('.cb-background-coronavirus')!
          .getAnimations({ subtree: true }).length,
    )
  expect(await moving()).toBe(2)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(moving).toBe(0)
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
  const piece = player.locator('.confetti-base').first()
  await expect(piece).toBeVisible()
  await player.emulateMedia({ reducedMotion: 'reduce' })
  await expect(piece).toBeHidden()
  await player.emulateMedia({ reducedMotion: 'no-preference' })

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

test('backgrounds and cursors stay in the browser for a week', async ({
  request,
}) => {
  const week = 'public, max-age=604800'
  for (const [path, cacheControl] of [
    ['/background-cells/coronavirus.svg?v=2', week],
    ['/cursor/poroto-md.png?v=2', week],
  ]) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    expect(response.headers()['cache-control'], path).toBe(cacheControl)
  }

  const missing = await request.get('/background-cells/missing.jpg')
  expect(missing.status()).toBe(404)
  expect(missing.headers()['cache-control']).not.toContain('max-age=604800')
})
