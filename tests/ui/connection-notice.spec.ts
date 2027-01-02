import net from 'node:net'
import { chromium, Page } from '@playwright/test'
import { isolateBrowserNetwork } from '../../scripts/browser-isolation'
import { baseURL, firestorePort } from './environment'
import { expect, expectNoHorizontalOverflow, test } from './fixtures'
import { createReadyRoom, openCards, testPlayerNames } from './room-setup'

const copy = {
  es: {
    draw: 'Próximo número',
    close: 'Cerrar',
    notice: 'Sin conexión. Puede que falten números que ya salieron.',
    path: '',
    play: 'Jugar',
  },
  en: {
    draw: 'Next number',
    close: 'Close',
    notice: 'No connection. Some called numbers may be missing.',
    path: '/en',
    play: 'Play',
  },
}

const notice = (page: Page, text: string) =>
  page
    .getByRole('region', { name: /^(Avisos|Notifications)$/ })
    .getByRole('listitem')
    .filter({ hasText: text })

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
  const { close, draw, notice: text, path, play } = copy[locale]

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
    // It stays in view wherever someone looks during a game.
    const board = player.locator('.cb-game-controls .cb-box').first()
    await board.scrollIntoViewIfNeeded()
    await expect(notice(player, text)).toBeInViewport({ ratio: 1 })
    // Nor under the scrollbar of a narrow window.
    await player.setViewportSize({ width: 390, height: 664 })
    await expect
      .poll(() =>
        notice(player, text).evaluate(
          toast =>
            toast.getBoundingClientRect().right -
            document.body.getBoundingClientRect().right,
        ),
      )
      .toBeLessThanOrEqual(0)
    await firstMark(player).click()
    await expect(firstMark(player)).toHaveAttribute('aria-pressed', 'true')

    await player.context().setOffline(false)
    await expect(notice(player, text)).toHaveCount(0)
    await expect(player.getByTestId('called-number')).toHaveCount(1)

    // Then the host, who closes it.
    await host.context().setOffline(true)
    await expect(notice(host, text)).toBeInViewport({ ratio: 1 })
    await expect(notice(player, text)).toHaveCount(0)
    // The library takes a click that slips sideways for a drag.
    await host.getByRole('button', { name: close, exact: true }).hover()
    const { x, y, width, height } = (await host
      .getByRole('button', { name: close, exact: true })
      .boundingBox())!
    await host.mouse.move(x + width / 2, y + height / 2)
    await host.mouse.down()
    await host.mouse.move(x + width / 2 + 2, y + height / 2)
    await host.mouse.up()
    await expect(notice(host, text)).toHaveCount(0)
    await host.context().setOffline(false)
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
    const toasts = player.locator('[data-sonner-toast]')
    await expect(toasts).toHaveCount(1)
    await player.locator('#language').selectOption('en')
    await expect(notice(player, copy.en.notice)).toBeVisible()
    await expect(toasts).toHaveCount(1)

    network.setCut(false)
    await expect(toasts).toHaveCount(0, { timeout: 45_000 })
    await expect(player.getByTestId('called-number')).toHaveCount(1)
  } finally {
    await browser.close()
    network.close()
  }
})
