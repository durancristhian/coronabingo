import { APIRequestContext, Page } from '@playwright/test'
import earlierTickets from '../../public/tickets.json'
import ownTickets from '../../public/tickets-v2.json'
import { firestorePort, projectId } from './environment'
import { test, expect } from './fixtures'
import {
  createReadyRoom,
  restartFromSetup,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

const roomIdOf = (page: Page) => page.url().match(/\/room\/([^/?#]+)/)![1]

/** Leaves the game as one started before rooms had a card version. */
async function removeVersion(request: APIRequestContext, roomId: string) {
  const response = await request.patch(
    `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/rooms/${roomId}?updateMask.fieldPaths=ticketsVersion`,
    { data: { fields: {} }, headers: { Authorization: 'Bearer owner' } },
  )
  expect(response.ok()).toBe(true)
  expect((await response.json()).fields).not.toHaveProperty('ticketsVersion')
}

async function openPlayer(page: Page, roomURL: string, name: string) {
  await page.goto(roomURL)
  await page
    .getByTestId('player-row')
    .filter({ hasText: name })
    .getByRole('button', { name: 'Jugar', exact: true })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

const expectCards = async (page: Page, catalog: (number | null)[][]) => {
  const cards = page.getByTestId('bingo-card')
  await expect(cards).toHaveCount(2)
  await expect
    .poll(() =>
      cards.evaluateAll(
        (all, tickets) =>
          all.every(card => {
            const id = Number(
              card.querySelector('p')!.textContent!.match(/\d+/),
            )
            const numbers = tickets[id - 1].filter(Boolean).join('')
            return (
              card.querySelector('.cb-ticket-grid')!.textContent === numbers
            )
          }),
        catalog,
      ),
    )
    .toBe(true)
}

test('a game from before keeps its cards and marks, and the next one uses our own', async ({
  page,
  playerPage,
  request,
}) => {
  await createReadyRoom(page, 'Partida anterior')
  const roomURL = page.url()
  const roomId = roomIdOf(page)
  await removeVersion(request, roomId)

  await openPlayer(page, roomURL, testPlayerNames.host)
  await openPlayer(playerPage, roomURL, testPlayerNames.player)
  await expectCards(page, earlierTickets)
  await expectCards(playerPage, earlierTickets)

  const marks = playerPage.locator(
    '[data-testid="bingo-card"] [aria-pressed="true"]',
  )
  const cells = playerPage.locator('[data-testid="bingo-card"] [aria-pressed]')
  await cells.nth(0).click()
  await cells.nth(20).click()
  await expect(marks).toHaveCount(2)
  const marked = await marks.allTextContents()
  // Drawing changes the room, but not the cards of the game.
  await page
    .locator('#ticket-numbers:visible')
    .getByRole('button', { name: '7', exact: true })
    .click()
  await playerPage.reload()
  await expectCards(playerPage, earlierTickets)
  await expect(marks).toHaveText(marked)

  await page.goto(`${roomURL}/admin`)
  await restartFromSetup(page)
  await startReadyRoom(page)
  await openPlayer(page, roomURL, testPlayerNames.host)
  await expectCards(page, ownTickets)
  await expectCards(playerPage, ownTickets)
  await expect(marks).toHaveCount(0)
})

test('a new room plays, reloads and restarts with our own cards', async ({
  page,
}) => {
  await createReadyRoom(page, 'Sala nueva')
  const roomURL = page.url()
  await openPlayer(page, roomURL, testPlayerNames.player)
  await expectCards(page, ownTickets)
  const marks = page.locator('[data-testid="bingo-card"] [aria-pressed="true"]')
  await page
    .locator('[data-testid="bingo-card"] [aria-pressed]')
    .first()
    .click()
  await expect(marks).toHaveCount(1)
  await page.reload()
  await expectCards(page, ownTickets)
  await expect(marks).toHaveCount(1)

  await page.goto(`${roomURL}/admin`)
  await restartFromSetup(page)
  await startReadyRoom(page)
  await openPlayer(page, roomURL, testPlayerNames.player)
  await expectCards(page, ownTickets)
  await expect(marks).toHaveCount(0)
})
