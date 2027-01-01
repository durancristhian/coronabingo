import net from 'node:net'
import { chromium, Page } from '@playwright/test'
import { isolateBrowserNetwork } from '../../scripts/browser-isolation'
import { baseURL, firestorePort } from './environment'
import { expect, expectNoHorizontalOverflow, test } from './fixtures'
import { createReadyRoom, openCards, testPlayerNames } from './room-setup'

const copy = {
  es: {
    draw: 'Próximo número',
    label: 'Sin conexión',
    notice: 'Sin conexión. Puede que falten números que ya salieron.',
    path: '',
    play: 'Jugar',
  },
  en: {
    draw: 'Next number',
    label: 'No connection',
    notice: 'No connection. Some called numbers may be missing.',
    path: '/en',
    play: 'Play',
  },
}

const notice = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: text })
/** Wherever someone looks during a game, something says it. */
async function expectNoticeWhileScrolling(
  page: Page,
  { label, notice: text }: { label: string; notice: string },
) {
  const cards = page.getByTestId('bingo-card')
  const board = page.locator('.cb-game-controls .cb-box').first()
  for (const box of [cards.first(), cards.nth(1), board]) {
    const before = await box.boundingBox()
    await box.evaluate(element => element.scrollIntoView({ block: 'center' }))
    await expect(async () => {
      const seen = await Promise.all(
        [notice(page, text), box.getByText(label, { exact: true })].map(
          async item => {
            if (!(await item.count())) return false
            const { y, height } = (await item.boundingBox())!
            return y >= 0 && y + height <= page.viewportSize()!.height
          },
        ),
      )
      expect(seen).toContain(true)
    }).toPass()
    expect((await box.boundingBox())!.height).toBe(before!.height)
  }
  // Labels sit on the edge of the boxes, never over a number.
  const overlaps = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.cb-connection-label')]
    return [...document.querySelectorAll('.cb-ticket-cell')].filter(cell => {
      const a = cell.getBoundingClientRect()
      return labels.some(element => {
        const b = element.getBoundingClientRect()
        return (
          a.left < b.right &&
          b.left < a.right &&
          a.top < b.bottom &&
          b.top < a.bottom
        )
      })
    }).length
  })
  expect(overlaps).toBe(0)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(page.getByText(label, { exact: true })).toHaveCount(0)
}

const firstMark = (page: Page) =>
  page
    .getByTestId('bingo-card')
    .first()
    .getByRole('button')
    .first()
const top = async (page: Page) =>
  (await page
    .getByTestId('bingo-card')
    .first()
    .boundingBox())!.y

for (const locale of ['es', 'en'] as const) {
  const { draw, notice: text, path, play } = copy[locale]

  test(`${locale}: host and player know that they lost the connection, and catch up @mobile`, async ({
    page: host,
    playerPage: player,
  }) => {
    await createReadyRoom(host, `Conexión ${locale}`, { useOnlineCaller: true })
    const room = new URL(host.url()).pathname
    await host.goto(`${path}${room}`)
    await player.goto(`${path}${room}`)
    await openCards(host, testPlayerNames.host, play)
    await openCards(player, testPlayerNames.player, play)
    const next = host.getByRole('button', { name: draw })

    // The player is left behind while the host goes on.
    const before = await top(player)
    await player.context().setOffline(true)
    await next.click()
    await expect(host.getByTestId('called-number')).toHaveCount(1)
    await expect(notice(player, text)).toBeVisible()
    await expect(notice(host, text)).toHaveCount(0)
    await expect(player.getByTestId('called-number')).toHaveCount(0)
    expect(await top(player)).toBe(before)
    await expectNoHorizontalOverflow(player)
    await expectNoticeWhileScrolling(player, copy[locale])
    await firstMark(player).click()
    await expect(firstMark(player)).toHaveAttribute('aria-pressed', 'true')

    await player.context().setOffline(false)
    await expect(notice(player, text)).toHaveCount(0)
    await expect(player.getByTestId('called-number')).toHaveCount(1)

    // Then the host.
    await host.context().setOffline(true)
    await expect(notice(host, text)).toBeVisible()
    await expect(notice(player, text)).toHaveCount(0)
    await host.context().setOffline(false)
    await expect(notice(host, text)).toHaveCount(0)
    await expect(next).toHaveAttribute('aria-disabled', 'false')
    await next.click()
    await expect(player.getByTestId('called-number')).toHaveCount(2)
  })
}

/** A network that stays connected but stops carrying data when cut. */
async function createSilentNetwork() {
  const sockets = new Set<net.Socket>()
  let cut = false
  const proxy = net.createServer(client => {
    const server = net.connect(firestorePort, '127.0.0.1')
    for (const [from, to] of [
      [client, server],
      [server, client],
    ]) {
      sockets.add(from)
      from.on('data', data => cut || to.write(data))
      from.on('error', () => undefined)
      from.on('close', () => {
        sockets.delete(from)
        if (!cut) to.destroy()
      })
    }
  })
  await new Promise<void>(resolve => proxy.listen(0, '127.0.0.1', resolve))
  const { port } = proxy.address() as net.AddressInfo
  return {
    close: () => {
      sockets.forEach(socket => socket.destroy())
      proxy.close()
    },
    port,
    // Connections opened before or during a cut stay dead after it.
    setCut: (value: boolean) => {
      if (!value) sockets.forEach(socket => socket.removeAllListeners('data'))
      cut = value
    },
  }
}

test('a connection that carries no data is noticed although the device says it is online', async ({
  page: host,
}) => {
  test.setTimeout(150_000)
  const { notice: text } = copy.es
  const network = await createSilentNetwork()
  const browser = await chromium.launch({
    args: [
      `--host-resolver-rules=MAP 127.0.0.1:${firestorePort} 127.0.0.1:${network.port}`,
    ],
  })
  try {
    await createReadyRoom(host, 'Corte silencioso', { useOnlineCaller: true })
    const context = await browser.newContext({
      baseURL,
      serviceWorkers: 'block',
    })
    await isolateBrowserNetwork(context, { baseURL, firestorePort })
    const player = await context.newPage()
    await player.goto(host.url())
    await openCards(player, testPlayerNames.player)
    await openCards(host, testPlayerNames.host)

    network.setCut(true)
    await host.getByRole('button', { name: 'Próximo número' }).click()
    await expect(host.getByTestId('called-number')).toHaveCount(1)
    await expect(notice(player, text)).toBeVisible({ timeout: 45_000 })
    expect(await player.evaluate(() => navigator.onLine)).toBe(true)
    await expect(player.getByTestId('called-number')).toHaveCount(0)

    network.setCut(false)
    await expect(notice(player, text)).toHaveCount(0, { timeout: 45_000 })
    await expect(player.getByTestId('called-number')).toHaveCount(1)
  } finally {
    await browser.close()
    network.close()
  }
})
