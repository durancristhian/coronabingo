import { Page } from '@playwright/test'
import { readAnalyticsEvents } from './analytics'
import { withDeniedWrites } from './denied-writes'
import { firestorePort } from './environment'
import { test, expect, expectNoHorizontalOverflow } from './fixtures'
import {
  createReadyRoom,
  newGameNotice,
  openCards,
  replayGame,
  testPlayerNames,
} from './room-setup'

const samePlayers = { name: 'Jugar con las mismas personas' }
const emptyDraw = 'No salieron números todavía.'

const cardNames = (page: Page) =>
  page
    .getByTestId('bingo-card')
    .locator('p')
    .allInnerTexts()

const openReplay = (page: Page) => page.locator('#reboot-game:visible').click()

/** Waits for the save, because the ball takes longer to show. */
async function draw(page: Page, count: number) {
  await page.getByRole('button', { name: 'Próximo número' }).click()
  await expect(page.getByTestId('called-number')).toHaveCount(count)
}

test('everyone gets new cards in one step, without leaving the game @mobile', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Revancha', { useOnlineCaller: true })
  const lobbyURL = host.url()
  await openCards(host, testPlayerNames.host)
  await player.goto(lobbyURL)
  await openCards(player, testPlayerNames.player)
  const otherDevice = await host.context().newPage()
  await otherDevice.goto(host.url())
  await expect(otherDevice.getByTestId('bingo-card')).toHaveCount(2)

  await draw(host, 1)
  await openReplay(host)
  await expect(host.getByRole('dialog')).toContainText(
    'Se borrará el número que salió',
  )
  await host.locator('#close-modal').click()
  await draw(host, 2)
  const marked = player.locator(
    '[data-testid="bingo-card"] [aria-pressed=true]',
  )
  await player
    .getByTestId('bingo-card')
    .first()
    .getByRole('button')
    .first()
    .click()
  await expect(marked).toHaveCount(1)
  const before = await cardNames(player)

  // Left open on another device, this would end the next game.
  await openReplay(otherDevice)
  const dialog = otherDevice.getByRole('dialog')
  await expect(dialog).toContainText('Se borrarán los 2 números que salieron')
  await expect(dialog).toContainText('¿Alguien cantó bingo?')

  await replayGame(host)
  for (const page of [host, player, otherDevice]) {
    await expect(page.getByText(newGameNotice)).toBeVisible()
    await expect(page.getByText(emptyDraw)).toBeVisible()
    await expect(page.getByTestId('bingo-card')).toHaveCount(2)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await expect.poll(() => cardNames(player)).not.toEqual(before)
  await expect(marked).toHaveCount(0)
  // Not toBeFocused: in WebKit another page of the context holds the window.
  await expect
    .poll(() => host.evaluate(() => document.activeElement?.id))
    .toBe('next-number')
  await expect.poll(() => host.evaluate(() => window.scrollY)).toBe(0)

  await draw(host, 1)
  await expect(player.getByTestId('called-number')).toHaveCount(1)
  const date = expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
  const context = { schema_version: 'v1', ui_language: 'es' }
  expect(await readAnalyticsEvents(host, 'room_restarted')).toEqual([
    {
      eventName: 'room_restarted',
      eventParams: {
        ...context,
        first_restart: 'yes',
        replay_path: 'same_players',
        restart_number: 1,
        room_created_date: date,
      },
    },
  ])
  const starts = await readAnalyticsEvents(host, 'room_started')
  expect(starts).toHaveLength(2)
  expect(starts[0].eventParams).not.toHaveProperty('replay_path')
  expect(starts[1].eventParams).toEqual({
    ...context,
    number_meanings: 'shown',
    play_kind: 'replay',
    play_number: 2,
    player_count: 2,
    replay_path: 'same_players',
    room_created_date: date,
    spinner_mode: 'online',
  })
})

test('two devices of the host start a single game', async ({
  page: first,
  playerPage: second,
}) => {
  await createReadyRoom(first, 'Dos dispositivos')
  await second.goto(first.url())
  for (const page of [first, second]) {
    await openCards(page, testPlayerNames.host)
    await openReplay(page)
  }
  // Scripted clicks: a real one could find that the other device already won.
  await Promise.all(
    [first, second].map(page =>
      page
        .getByRole('button', samePlayers)
        .evaluate(button => (button as HTMLButtonElement).click()),
    ),
  )
  for (const page of [first, second]) {
    await expect(page.getByText(newGameNotice)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await expect
    .poll(async () => (await cardNames(first)).join())
    .toBe((await cardNames(second)).join())
  // A third game would announce itself again.
  await expect(first.getByText(newGameNotice)).toHaveCount(1)
  const replays = async () =>
    (
      await Promise.all(
        [first, second].map(page => readAnalyticsEvents(page, 'room_started')),
      )
    )
      .flat()
      .filter(event => event.eventParams.play_kind === 'replay').length
  await expect.poll(replays).toBe(1)
})

test('a failed replay keeps the game and never starts later by itself', async ({
  page: host,
  request,
}) => {
  await createReadyRoom(host, 'Revancha fallida', { useOnlineCaller: true })
  await openCards(host, testPlayerNames.host)
  await draw(host, 1)
  const before = await cardNames(host)
  await openReplay(host)
  const dialog = host.getByRole('dialog')
  const replay = dialog.getByRole('button', samePlayers)
  const error = dialog.getByRole('alert')
  const expectSameGame = async () => {
    await expect(error).toHaveText(
      'No pudimos empezar otra partida. Inténtalo de nuevo.',
    )
    await expect(replay).toBeEnabled()
    await expect(replay).toBeFocused()
    expect(await cardNames(host)).toEqual(before)
    await expect(dialog).toContainText('Se borrará el número que salió')
  }

  for (const target of ['room', 'players'] as const) {
    await withDeniedWrites(host, request, target, async () => {
      await replay.click()
      await expectSameGame()
    })
  }

  await host.context().setOffline(true)
  // Firestore only knows that it is offline after its own requests fail.
  await host.waitForTimeout(3000)
  await replay.click()
  await expectSameGame()
  await host.context().setOffline(false)
  await host.locator('#close-modal').click()
  await draw(host, 2)
  expect(await cardNames(host)).toEqual(before)
  expect(await readAnalyticsEvents(host, 'room_restarted')).toEqual([])

  await replayGame(host)
  await expect(host.getByText(newGameNotice)).toBeVisible()
})

test('a player who was offline gets the new cards and the notice', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Jugador sin señal')
  await player.goto(host.url())
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)
  const before = await cardNames(player)
  const comment = player.locator('#feedback-text')
  await comment.fill('Muy bueno')
  await player.context().setOffline(true)
  await replayGame(host)
  expect(await cardNames(player)).toEqual(before)
  await player.context().setOffline(false)
  await expect(player.getByText(newGameNotice)).toBeVisible()
  await expect.poll(() => cardNames(player)).not.toEqual(before)
  // A new game never takes anyone away from what they were writing.
  await expect(comment).toBeFocused()
})

test('en: the dialog fits a narrow phone and ignores a double tap', async ({
  page: host,
}) => {
  await createReadyRoom(host, 'Narrow replay', { useOnlineCaller: true })
  await host.setViewportSize({ width: 320, height: 568 })
  await host.goto(`/en${new URL(host.url()).pathname}`)
  await openCards(host, testPlayerNames.host, 'Play')
  await openReplay(host)
  const dialog = host.getByRole('dialog', { name: 'Play another game' })
  await expect(dialog).toContainText('This deals everyone new cards.')
  await expectNoHorizontalOverflow(host)
  await host.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  // What a second tap would hit right after the dialog opens, and later.
  const hit = (open: boolean) =>
    host.evaluate(async opening => {
      if (opening) document.getElementById('reboot-game')!.click()
      await new Promise(resolve => requestAnimationFrame(resolve))
      return ['replay-same-players', 'confirm'].map(id => {
        const box = document.getElementById(id)!.getBoundingClientRect()
        return !!document
          .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          ?.closest('button')
      })
    }, open)
  expect(await hit(true)).toEqual([false, false])
  await expect.poll(() => hit(false)).toEqual([true, true])

  await dialog
    .getByRole('button', { name: 'Play with the same players' })
    .click()
  await expect(
    host.getByText('A new game started. These are your new cards.'),
  ).toBeVisible()
})

test('a replay held by the network never starts after giving up on it', async ({
  page: host,
}) => {
  await createReadyRoom(host, 'Red colgada', { useOnlineCaller: true })
  await openCards(host, testPlayerNames.host)
  const before = await cardNames(host)
  let holding = true
  const held: (() => void)[] = []
  await host.route(
    url => url.port === String(firestorePort),
    async route => {
      if (holding) await new Promise<void>(resolve => held.push(resolve))
      await route.fallback()
    },
  )
  await openReplay(host)
  const dialog = host.getByRole('dialog')
  const replay = dialog.getByRole('button', samePlayers)
  await replay.click()
  await expect(replay).toBeDisabled()
  await expect.poll(() => held.length).toBeGreaterThan(0)
  await expect(dialog.getByRole('alert')).toHaveText(
    'No pudimos empezar otra partida. Inténtalo de nuevo.',
  )
  await replay.click()
  await expect(replay).toBeDisabled()
  await host.locator('#close-modal').click()
  holding = false
  held.forEach(release => release())

  // By the time a draw is saved, a replay sent before it would be too.
  await draw(host, 1)
  expect(await cardNames(host)).toEqual(before)
  expect(await readAnalyticsEvents(host, 'room_restarted')).toEqual([])
})
