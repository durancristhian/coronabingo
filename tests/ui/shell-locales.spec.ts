import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import {
  createReadyRoom,
  openAssignedCards,
  testPlayerNames,
} from './room-setup'

test('a player changes the language without leaving the room or cards', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Idioma en partida', { useOnlineCaller: true })
  const lobbyURL = host.url()

  await player.goto(lobbyURL)
  const ticketIds = await openAssignedCards(player, testPlayerNames.player)
  const spanishURL = new URL(player.url())

  await player
    .getByRole('combobox', { name: 'Idioma', exact: true })
    .selectOption('es')
  const playerCardOpenedEvent = {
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
    .poll(() => readAnalyticsEvents(player))
    .toEqual([playerCardOpenedEvent])

  await player
    .getByRole('combobox', { name: 'Idioma', exact: true })
    .selectOption('en')

  const englishURL = new URL(player.url())
  expect(
    englishURL.pathname
      .split('/')
      .filter(Boolean)
      .slice(-2),
  ).toEqual(
    spanishURL.pathname
      .split('/')
      .filter(Boolean)
      .slice(-2),
  )
  await expect(
    player.getByRole('heading', {
      name: `Hi ${testPlayerNames.player}, you are in the room Idioma en partida`,
    }),
  ).toBeVisible()
  await expect(
    player.getByRole('heading', { name: 'Called numbers' }),
  ).toBeVisible()
  await expect(player.getByTestId('bingo-card')).toHaveCount(2)
  for (const ticketId of ticketIds) {
    await expect(
      player.getByText(`Card No. ${ticketId}`, { exact: true }),
    ).toBeVisible()
  }

  await expect
    .poll(() => readAnalyticsEvents(player))
    .toEqual([
      playerCardOpenedEvent,
      {
        eventName: 'language_changed',
        eventParams: {
          from_language: 'es',
          page_type: 'player_card',
          schema_version: 'v1',
          to_language: 'en',
          ui_language: 'en',
        },
      },
    ])

  await player.reload()
  await expect.poll(() => readAnalyticsEvents(player)).toHaveLength(2)

  await host.goto(lobbyURL)
  await openAssignedCards(host, testPlayerNames.host)
  await host.getByRole('button', { name: 'Próximo número' }).click()
  const drawn = host.getByTestId('called-number').first()
  await expect(drawn).toHaveText(/^(?:[1-9]|[1-8][0-9]|90)$/)
  const drawnNumber = await drawn.innerText()
  await expect(player.getByTestId('called-number')).toHaveText(drawnNumber)

  const dreamIllustration = player.locator('.cb-dream-illustration img')
  await expect(dreamIllustration).toHaveAttribute(
    'src',
    new RegExp(`^/_next/static/media/${drawnNumber}\\.[0-9a-f]{8}\\.svg$`),
  )
  await expect
    .poll(() =>
      dreamIllustration.evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0)
})
