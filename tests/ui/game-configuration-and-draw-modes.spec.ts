import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { firestorePort, projectId } from './environment'
import { createReadyRoom, testPlayerNames } from './room-setup'

const allButLastNumber = Array.from({ length: 89 }, (_, index) => index + 1)

async function openCards(page: Page, name: string) {
  const playerRow = page.getByTestId('player-row').filter({ hasText: name })
  await playerRow.getByRole('button', { name: /^Jugar/ }).click()
  await expect(
    page.getByRole('heading', { name: new RegExp(`Hola ${name},`) }),
  ).toBeVisible()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

async function seedSelectedNumbers(roomId: string, selectedNumbers: number[]) {
  const response = await fetch(
    `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/rooms/${roomId}?updateMask.fieldPaths=selectedNumbers`,
    {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fields: {
          selectedNumbers: {
            arrayValue: {
              values: selectedNumbers.map(number => ({
                integerValue: String(number),
              })),
            },
          },
        },
      }),
    },
  )

  expect(
    response.ok,
    'The local Firestore Emulator accepts the test seed',
  ).toBe(true)
}

function roomIdFromLobby(url: string) {
  const [, , roomId] = new URL(url).pathname.split('/')
  if (!roomId) throw new Error('The room lobby URL did not include a room ID')

  return roomId
}

test('the host manually synchronizes a draw and a player cannot change it', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Sala de bolillero manual')
  const lobbyURL = host.url()

  await player.goto(lobbyURL)
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)

  const hostNumber = host.locator('#ticket-numbers').getByRole('button', {
    name: '7',
    exact: true,
  })
  const playerNumber = player
    .locator('#ticket-numbers')
    .getByRole('listitem')
    .nth(6)

  await expect(
    host.getByRole('button', { name: 'Próximo número' }),
  ).toHaveCount(0)
  await expect(
    player.getByRole('button', { name: 'Próximo número' }),
  ).toHaveCount(0)

  await hostNumber.click()
  await expect(hostNumber).toHaveClass(/cb-number-board-cell--called/)
  await expect(playerNumber).toHaveClass(/cb-number-board-cell--called/)
  await expect(host.getByTestId('called-number')).toHaveText(['7'])
  await expect(player.getByTestId('called-number')).toHaveText(['7'])

  await playerNumber.click()
  await expect(hostNumber).toHaveClass(/cb-number-board-cell--called/)
  await expect(playerNumber).toHaveClass(/cb-number-board-cell--called/)

  await hostNumber.click()
  await expect(hostNumber).not.toHaveClass(/cb-number-board-cell--called/)
  await expect(playerNumber).not.toHaveClass(/cb-number-board-cell--called/)
  await expect(host.getByTestId('called-number')).toHaveCount(0)
  await expect(player.getByTestId('called-number')).toHaveCount(0)
})

test('the host sees taps before they are saved, and only saved ones after a failure @mobile', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Bolillero con demora')
  await player.goto(host.url())
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)
  const board = host.locator('#ticket-numbers')
  const tap = (number: number) =>
    board.getByRole('button', { name: String(number), exact: true }).click()
  const marked = board.getByRole('button', { pressed: true })
  const saves = /documents:commit/

  let release = () => undefined as void
  const held = new Promise<void>(resolve => (release = resolve))
  await host.route(saves, async route => {
    await held
    await route.continue()
  })
  await tap(7)
  await tap(8)
  await tap(8)
  await tap(9)
  await expect(marked).toHaveText(['7', '9'])
  await expect(player.getByTestId('called-number')).toHaveCount(0)

  release()
  // Newest first, as tapped.
  await expect(player.getByTestId('called-number')).toHaveText(['9', '7'])
  await expect(host.getByTestId('called-number')).toHaveText(['9', '7'])
  await expect(marked).toHaveText(['7', '9'])

  await host.unroute(saves)
  await host.route(saves, route =>
    route.fulfill({
      status: 403,
      headers: { 'access-control-allow-origin': '*' },
      json: { error: { code: 403, status: 'PERMISSION_DENIED', message: '' } },
    }),
  )
  await tap(10)
  await expect(
    host.getByRole('alert').filter({ hasText: 'No pudimos guardar el número' }),
  ).toBeVisible()
  await expect(marked).toHaveText(['7', '9'])
})

test('the last online draw reaches 90 unique numbers and disables the control', async ({
  page: host,
}) => {
  await createReadyRoom(host, 'Sala límite de bolillero', {
    useOnlineCaller: true,
  })
  await seedSelectedNumbers(roomIdFromLobby(host.url()), allButLastNumber)
  await openCards(host, testPlayerNames.host)

  const nextNumber = host.getByRole('button', { name: 'Próximo número' })
  await expect(nextNumber).toBeEnabled()
  await expect(host.getByTestId('called-number')).toHaveCount(89)

  await nextNumber.click()
  await expect(host.getByTestId('called-number')).toHaveCount(90)
  await expect
    .poll(() => host.getByTestId('called-number').allTextContents())
    .toContain('90')
  await expect(nextNumber).toBeDisabled()

  const drawnNumbers = await host.getByTestId('called-number').allTextContents()
  expect(new Set(drawnNumbers).size).toBe(90)
})
