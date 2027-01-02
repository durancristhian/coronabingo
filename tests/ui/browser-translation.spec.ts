import { Page } from '@playwright/test'
import { dreams } from '../../locales/es/playerId.json'
import tickets from '../../public/tickets-v2.json'
import { withDeniedWrites } from './denied-writes'
import { expect, test } from './fixtures'
import {
  configureRoom,
  createRoom,
  openCards,
  setRoomField,
  testPlayerNames,
} from './room-setup'

/**
 * Imitates Chrome's translator: it replaces each text with two <font>, also the
 * ones that appear later, and when its answer is late it still writes the text
 * it had asked for. The brackets stand for the translation.
 */
const translate = (page: Page) =>
  page.addInitScript(() => {
    const ANSWER_TIME = 1500
    const asked = new WeakSet<Node>()
    const ask = (root: Node) => {
      const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (
        let node: Node | null = texts.currentNode;
        node;
        node = texts.nextNode()
      ) {
        const text = node
        const original = text.nodeValue
        if (
          text.nodeType !== Node.TEXT_NODE ||
          !original?.trim() ||
          asked.has(text) ||
          text.parentElement?.closest('font, script, style, title, option')
        )
          continue
        asked.add(text)
        setTimeout(() => {
          const outer = document.createElement('font')
          const inner = document.createElement('font')
          inner.textContent = `[${original}]`
          outer.append(inner)
          text.parentNode?.replaceChild(outer, text)
        }, ANSWER_TIME)
      }
    }
    document.addEventListener('DOMContentLoaded', () => {
      new MutationObserver(changes =>
        changes.forEach(({ addedNodes, target }) => {
          ask(target)
          addedNodes.forEach(ask)
        }),
      ).observe(document.body, {
        characterData: true,
        childList: true,
        subtree: true,
      })
      ask(document.body)
    })
  })

const call = (page: Page, numbers: number[]) =>
  setRoomField(page, 'selectedNumbers', {
    arrayValue: {
      values: [...numbers].reverse().map(integerValue => ({ integerValue })),
    },
  })

const meaningOf = (number: number) => (dreams as Record<string, string>)[number]

// Soft: one text that stays old does not hide the others.
test('a translated room setup keeps its amount and its notices up to date', async ({
  page,
  request,
}) => {
  await createRoom(page, 'Traducida')
  await translate(page)
  await page.reload()
  await expect(page.getByText('[Van a jugar 0 personas]')).toBeVisible()
  for (const name of ['Ana', 'Bruno']) {
    await page.locator('#name').fill(name)
    await page.locator('#add-player').click()
    await expect(page.locator('#players-list')).toContainText(name)
  }
  await expect.soft(page.getByText('[Van a jugar 2 personas]')).toBeVisible()

  // The next writes are denied: this one has to be saved before.
  const saved = page.waitForResponse(/documents:commit/)
  await page.locator('#adminId').selectOption({ label: 'Ana' })
  await saved
  await withDeniedWrites(page, request, 'room', async () => {
    await page.locator('#configure-room').click()
    await expect(page.locator('[data-sonner-toaster]')).toContainText(
      '[No pudimos guardar la sala.',
    )
  })
})

test('a translated game keeps its texts up to date', async ({
  page: host,
  playerPage: player,
}) => {
  await createRoom(host, 'Traducida')
  await configureRoom(host, { useOnlineCaller: true })
  await host.locator('#configure-room').click()
  await expect(host.getByTestId('player-row')).toHaveCount(2)
  const lobby = host.url()
  for (const page of [host, player]) {
    await translate(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(lobby)
  }
  await openCards(host, testPlayerNames.host)
  await openCards(player, testPlayerNames.player)
  const firstCard = player.getByTestId('bingo-card').first()
  const [id] = (await firstCard.locator('p').innerText()).match(/\d+/) || []
  const row = tickets[Number(id) - 1].slice(0, 9).filter(Boolean) as number[]
  await firstCard
    .getByRole('button')
    .first()
    .click()

  const near = host.locator('#near-line')
  await expect(near).toContainText('[a nadie más le falta 1 número todavía.]')
  await call(host, row.slice(0, 4))
  await expect.soft(near).toContainText('[a 1 persona le falta 1 número.]')
  await expect(near).toContainText('Línea')

  await call(host, row)
  await expect(near).toContainText('[ya puede cantarla]')
  await expect(player.locator('.cb-cage-meaning')).toContainText(
    `[${meaningOf(row[4])}]`,
  )
  await player.locator('#claim-line').click()
  await expect(player.locator('#claim-line-hint')).toHaveText(
    '[Ya la cantaste]',
  )
  await expect.soft(player.locator('#claim-line')).toHaveText('[¡Línea!]')

  // The second number comes before the translation of the first one.
  const [first, second] = [88, 89, 90, 1].filter(n => !row.includes(n))
  const meaning = player.locator('.cb-cage-meaning strong')
  await call(host, [...row, first])
  await expect(meaning).toHaveText(meaningOf(first))
  await call(host, [...row, first, second])
  await expect(meaning).toHaveText(`[${meaningOf(second)}]`)
})
