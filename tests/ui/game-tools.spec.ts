import { Page } from '@playwright/test'
import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import { createReadyRoom, testPlayerNames } from './room-setup'

async function openPlayerCards(
  page: Page,
  name: string,
  playButtonName = 'Jugar',
) {
  const playerRow = page.getByTestId('player-row').filter({ hasText: name })
  await playerRow
    .getByRole('button', { name: new RegExp(`^${playButtonName}`) })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

async function replaceAudio(page: Page) {
  await page.evaluate(() => {
    const soundWindow = window as typeof window & { playedSounds: string[] }
    soundWindow.playedSounds = []

    class TestAudio {
      volume = 1
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      private timer: ReturnType<typeof setTimeout> | undefined

      constructor(src: string) {
        soundWindow.playedSounds.push(src)
      }

      play() {
        this.timer = setTimeout(() => this.onended?.(), 500)
        return Promise.resolve()
      }

      pause() {
        clearTimeout(this.timer)
      }

      remove() {
        return undefined
      }
    }

    Object.defineProperty(window, 'Audio', {
      configurable: true,
      value: TestAudio,
    })
  })
}

async function readPlayedSounds(page: Page) {
  return page.evaluate(() => {
    const soundWindow = window as typeof window & { playedSounds: string[] }

    return soundWindow.playedSounds
  })
}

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
  await openPlayerCards(player, testPlayerNames.player)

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
    .poll(async () =>
      (await readAnalyticsEvents(player)).filter(
        event => event.eventName === 'player_card_opened',
      ),
    )
    .toEqual([expectedCardOpenedEvent])

  const playerId = new URL(player.url()).pathname.split('/').pop()
  expect(playerId).toBeTruthy()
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
    .poll(async () =>
      (await readAnalyticsEvents(player)).filter(
        event => event.eventName === 'player_card_opened',
      ),
    )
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

  await expect
    .poll(async () =>
      (await readAnalyticsEvents(player)).filter(
        event => event.eventName === 'background_selected',
      ),
    )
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
    ])

  const privateBackgroundUrl = 'https://private.example/background.png'
  await player.locator('#background').fill(privateBackgroundUrl)
  await player.locator('#background').press('Tab')

  await expect
    .poll(async () =>
      (await readAnalyticsEvents(player)).filter(
        event => event.eventName === 'background_selected',
      ),
    )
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
    ])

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
    .poll(async () =>
      (await readAnalyticsEvents(player)).filter(
        event => event.eventName === 'background_selected',
      ),
    )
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
  await openPlayerCards(player, testPlayerNames.player, 'Play')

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

test('host celebration and sound reach another player context', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Herramientas del host')
  const lobbyURL = host.url()

  await player.goto(lobbyURL)
  await openPlayerCards(player, testPlayerNames.player)
  await openPlayerCards(host, testPlayerNames.host)
  await replaceAudio(host)
  await replaceAudio(player)

  await host.locator('#celebrations:visible').click()
  const celebrations = host.getByRole('dialog', { name: 'Festejos' })
  await celebrations
    .getByRole('button', { name: 'Mostrar confeti', exact: true })
    .evaluate(button => {
      const celebration = button as HTMLButtonElement
      celebration.click()
      celebration.click()
    })
  await expect(player.locator('.confetti-base')).toHaveCount(20)

  await expect
    .poll(async () => {
      const events = await readAnalyticsEvents(host)
      return events.filter(event => event.eventName === 'celebration_used')
    })
    .toEqual([
      {
        eventName: 'celebration_used',
        eventParams: {
          celebration_type: 'confetti',
          first_use_in_play: 'yes',
          play_number: 1,
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
    ])

  await celebrations
    .getByRole('button', { name: 'Ocultar confeti', exact: true })
    .click()
  await expect(player.locator('.confetti-base')).toHaveCount(0)
  await celebrations
    .getByRole('button', { name: 'Mostrar globos', exact: true })
    .click()
  await expect(player.locator('.balloon')).toHaveCount(25)

  await expect
    .poll(async () => {
      const events = await readAnalyticsEvents(host)
      return events.filter(event => event.eventName === 'celebration_used')
    })
    .toEqual([
      {
        eventName: 'celebration_used',
        eventParams: {
          celebration_type: 'confetti',
          first_use_in_play: 'yes',
          play_number: 1,
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
      {
        eventName: 'celebration_used',
        eventParams: {
          celebration_type: 'balloons',
          first_use_in_play: 'no',
          play_number: 1,
          schema_version: 'v1',
          ui_language: 'es',
        },
      },
    ])
  await celebrations.locator('#close-modal').click()

  const soundPath = '/sounds/cardi-b/coronavirus.mp3'
  await host.locator('#sounds:visible').click()
  const firstSound = host
    .getByRole('dialog', { name: 'Sonidos' })
    .getByRole('button', {
      name: 'Reproducir Cardi B - Coronavirus',
      exact: true,
    })
  await firstSound.evaluate(button => {
    const sound = button as HTMLButtonElement
    sound.click()
    sound.click()
  })
  await expect
    .poll(() => readPlayedSounds(player))
    .toContainEqual(expect.stringContaining(soundPath))

  await expect
    .poll(async () => {
      const events = await readAnalyticsEvents(host)
      return events.filter(event => event.eventName === 'sound_used')
    })
    .toEqual([
      {
        eventName: 'sound_used',
        eventParams: {
          first_use_in_play: 'yes',
          play_number: 1,
          schema_version: 'v1',
          sound_catalog: 'standard',
          sound_key: 'cardi_b_coronavirus',
          ui_language: 'es',
        },
      },
    ])

  await expect(firstSound).toBeEnabled()
  await host
    .getByRole('dialog', { name: 'Sonidos' })
    .getByRole('button', {
      name: 'Reproducir Chino cirujano - Pero pagaraprata',
      exact: true,
    })
    .click()

  await expect
    .poll(async () => {
      const events = await readAnalyticsEvents(host)
      return events.filter(event => event.eventName === 'sound_used')
    })
    .toEqual([
      {
        eventName: 'sound_used',
        eventParams: {
          first_use_in_play: 'yes',
          play_number: 1,
          schema_version: 'v1',
          sound_catalog: 'standard',
          sound_key: 'cardi_b_coronavirus',
          ui_language: 'es',
        },
      },
      {
        eventName: 'sound_used',
        eventParams: {
          first_use_in_play: 'no',
          play_number: 1,
          schema_version: 'v1',
          sound_catalog: 'standard',
          sound_key: 'chino_cirujano_pagaraprata',
          ui_language: 'es',
        },
      },
    ])

  const eventPayload = JSON.stringify(await readAnalyticsEvents(host))
  const roomId = new URL(lobbyURL).pathname
    .split('/')
    .filter(Boolean)
    .pop()
  expect(eventPayload).not.toContain(roomId)
  expect(eventPayload).not.toContain(soundPath)
})

test('sounds, backgrounds and cursors stay in the browser for a week', async ({
  request,
}) => {
  const week = 'public, max-age=604800'
  for (const [path, cacheControl] of [
    ['/sounds/cardi-b/coronavirus.mp3', week],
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

  const missing = await request.get('/sounds/missing.mp3')
  expect(missing.status()).toBe(404)
  expect(missing.headers()['cache-control']).not.toContain('max-age=604800')
})
