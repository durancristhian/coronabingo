import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { readAnalyticsEvents } from './analytics'
import { baseURL, firestorePort } from './environment'
import { isolateBrowserNetwork } from '../../scripts/browser-isolation'
import { createReadyRoom, testPlayerNames } from './room-setup'

async function openCards(page: Page, name: string) {
  await page
    .getByTestId('player-row')
    .filter({ hasText: name })
    .getByRole('button', { name: /^Jugar/ })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

async function startGame(host: Page, player: Page, useOnlineCaller: boolean) {
  await createReadyRoom(host, 'Sala del bolillero', { useOnlineCaller })
  await player.goto(host.url())
  await openCards(player, testPlayerNames.player)
  await openCards(host, testPlayerNames.host)
}

const numbers = (page: Page) => page.getByTestId('called-number')
const cageResults = async (page: Page) =>
  (await readAnalyticsEvents(page))
    .filter(event => event.eventName === 'bingo_cage_result')
    .map(event => event.eventParams)
/** Stops the room's updates, as while Firestore waits to connect again. */
async function silenceUpdates(page: Page) {
  await page.addInitScript(() => {
    const { prototype } = XMLHttpRequest
    const { open } = prototype
    const name = 'onreadystatechange'
    const native = Object.getOwnPropertyDescriptor(prototype, name)!
    const updates = new WeakSet<XMLHttpRequest>()
    prototype.open = function(this: XMLHttpRequest, ...args: unknown[]) {
      if (args[0] === 'GET' && String(args[1]).includes('/Listen/channel')) {
        updates.add(this)
      }
      return Reflect.apply(open, this, args)
    } as typeof open
    Object.defineProperty(prototype, name, {
      ...native,
      set(handler: XMLHttpRequest['onreadystatechange']) {
        native.set!.call(
          this,
          handler &&
            function(this: XMLHttpRequest, event: Event) {
              const { dataset } = document.documentElement
              const deliver = () => handler.call(this, event)
              if (!updates.has(this) || dataset.updates !== 'silent') {
                return deliver()
              }
              dataset.updatesHeld = 'true'
              addEventListener('updates-return', deliver, { once: true })
            },
        )
      },
    })
  })
  return {
    start: () =>
      page.evaluate(() => {
        document.documentElement.dataset.updates = 'silent'
      }),
    end: () =>
      page.evaluate(() => {
        delete document.documentElement.dataset.updates
        dispatchEvent(new Event('updates-return'))
      }),
  }
}
const context = {
  schema_version: 'v1',
  spinner_mode: 'online',
  ui_language: 'es',
}

test('impatient taps draw one number and the keyboard can go on @mobile', async ({
  page: host,
  playerPage: player,
}) => {
  await startGame(host, player, true)
  for (const page of [host, player]) {
    await expect(page.locator('.cb-cage canvas')).toBeVisible()
  }

  const next = host.locator('#next-number')
  await next.evaluate((button: HTMLButtonElement) => {
    button.focus()
    for (let i = 0; i < 5; i++) button.click()
  })
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(numbers(host)).toHaveCount(1)
  await expect(next).toHaveAttribute('aria-disabled', 'false')
  await expect(next).toBeFocused()
  await expect(numbers(host)).toHaveCount(1)
  await expect(numbers(player)).toHaveCount(1)
  for (const page of [host, player]) {
    expect(await cageResults(page)).toEqual([
      { ...context, result: 'animated' },
    ])
  }

  await host.keyboard.press('Enter')
  await expect(numbers(host)).toHaveCount(2)
  await expect(numbers(player)).toHaveCount(2)
  const called = await numbers(host).allTextContents()
  await expect(numbers(player)).toHaveText(called)
  await expect(
    player.getByRole('status').filter({ hasText: `Salió el ${called[0]}, ` }),
  ).toHaveCount(1)
  for (const page of [host, player]) {
    await expect(page.locator('.cb-number-board-cell--called')).toHaveCount(2)
  }

  await player.reload()
  await expect(numbers(player)).toHaveText(called)
})

test('the host sees each saved number while the room sends no updates', async ({
  page: host,
  playerPage: player,
}) => {
  const updates = await silenceUpdates(host)
  await startGame(host, player, true)
  await updates.start()

  const next = host.locator('#next-number')
  for (let count = 1; count <= 2; count++) {
    await next.click()
    await expect(numbers(player)).toHaveCount(count)
    await expect(numbers(host)).toHaveCount(count)
    await expect(next).toHaveAttribute('aria-disabled', 'false')
  }
  const called = await numbers(player).allTextContents()
  await expect(numbers(host)).toHaveText(called)

  // The silence depends on how the SDK connects: without it this proves nothing.
  await expect(host.locator('html')).toHaveAttribute('data-updates-held')
  await host.evaluate(() => {
    const { dataset } = document.documentElement
    new MutationObserver(() => {
      const shown = document.querySelectorAll('[data-testid=called-number]')
      if (shown.length < 2) dataset.numberHidden = 'true'
    }).observe(document.body, { childList: true, subtree: true })
  })
  await updates.end()
  await next.click()
  await expect(numbers(player)).toHaveCount(3)
  await expect(numbers(host)).toHaveText(
    await numbers(player).allTextContents(),
  )
  await expect(host.locator('html')).not.toHaveAttribute('data-number-hidden')
})

test('a browser without canvas and one with reduced motion keep playing', async ({
  page: host,
  playerPage: player,
}) => {
  await player.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await host.emulateMedia({ reducedMotion: 'reduce' })
  await startGame(host, player, true)
  await expect(
    player.getByRole('heading', { name: 'Últimos números' }),
  ).toBeVisible()
  await expect(host.locator('.cb-cage canvas')).toBeVisible()

  for (let count = 1; count <= 2; count++) {
    await host.locator('#next-number').click()
    await expect(numbers(host)).toHaveCount(count)
    await expect(numbers(player)).toHaveCount(count)
  }
  await expect(numbers(player)).toHaveText(
    await numbers(host).allTextContents(),
  )
  expect(await cageResults(host)).toEqual([
    { ...context, result: 'reduced_motion' },
  ])
  expect(await cageResults(player)).toEqual([
    { ...context, reason: 'no_canvas', result: 'fallback' },
  ])
})

test('physical balls also leave the cage and corrections remove them', async ({
  page: host,
  playerPage: player,
}) => {
  await startGame(host, player, false)
  const mark = (number: string) =>
    host
      .locator('#ticket-numbers')
      .getByRole('button', { name: number, exact: true })
      .click()
  await mark('50')
  await mark('7')
  await expect(numbers(player)).toHaveText(['7', '50'])
  await mark('50')
  await expect(numbers(player)).toHaveText(['7'])
  await expect(numbers(host)).toHaveText(['7'])
  // The player reads the board, so each called number says so.
  const board = player.locator('#ticket-numbers')
  await expect(board.getByRole('listitem')).toHaveCount(90)
  await expect(board.getByRole('button')).toHaveCount(0)
  await expect(player.locator('.cb-number-board-cell--called')).toHaveText([
    '7 salió',
  ])
})

for (const locale of ['es', 'en']) {
  test(`${locale}: the cage card keeps its padding at every width`, async ({
    page,
  }, testInfo) => {
    await createReadyRoom(page, 'Medidas', { useOnlineCaller: true })
    await openCards(page, testPlayerNames.host)
    if (locale === 'en') {
      await page
        .getByRole('combobox', { name: 'Idioma', exact: true })
        .selectOption('en')
      await expect(page).toHaveURL(/\/en\/room\//)
    }
    const card = page.locator('.cb-game-last-numbers .cb-box')
    const widths = [320, 390, 768, 1024, 1280]
    const emptyHeights: number[] = []
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      const [cage, empty, box] = await Promise.all([
        card.locator('canvas').boundingBox(),
        card
          .getByText(
            locale === 'en'
              ? 'No numbers yet.'
              : 'No salieron números todavía.',
          )
          .boundingBox(),
        card.boundingBox(),
      ])
      expect(empty!.y).toBeGreaterThanOrEqual(cage!.y + cage!.height)
      emptyHeights.push(box!.height)
      await testInfo.attach(`empty-cage-${locale}-${width}`, {
        body: await card.screenshot({
          path: testInfo.outputPath(`empty-${width}.png`),
        }),
        contentType: 'image/png',
      })
    }
    await page.locator('#next-number').click()
    await expect(numbers(page)).toHaveCount(1)
    for (const [index, width] of widths.entries()) {
      await page.setViewportSize({ width, height: 800 })
      expect(
        (await card.boundingBox())!.height,
        `the first number moves nothing at ${width}px`,
      ).toBeCloseTo(emptyHeights[index], 0)
      const outside = await card.evaluate(box => {
        const style = getComputedStyle(box)
        const bounds = box.getBoundingClientRect()
        const left = bounds.left + parseFloat(style.paddingLeft)
        const right = bounds.right - parseFloat(style.paddingRight)
        return Array.from(
          box.querySelectorAll('canvas, strong, .cb-cage-dream, #next-number'),
        )
          .map(element => element.getBoundingClientRect())
          .filter(rect => rect.left < left - 1 || rect.right > right + 1).length
      })
      expect(outside, `outside the padding at ${width}px`).toBe(0)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
      await testInfo.attach(`cage-${locale}-${width}`, {
        body: await card.screenshot(),
        contentType: 'image/png',
      })
    }
  })
}

test('the longest meaning fits next to the cage on a touch screen', async ({
  browser,
  page: host,
}) => {
  await createReadyRoom(host, 'Pantalla táctil')
  await openCards(host, testPlayerNames.host)
  await host
    .locator('#ticket-numbers')
    .getByRole('button', { name: '70', exact: true })
    .click()
  await expect(numbers(host)).toHaveText(['70'])
  const phone = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
    viewport: { width: 320, height: 568 },
  })
  await isolateBrowserNetwork(phone, { baseURL, firestorePort })
  try {
    const page = await phone.newPage()
    await page.goto(host.url())
    await expect(numbers(page)).toHaveText(['70'])
    expect(
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    ).toBe(true)
    const [area, text, link] = await Promise.all(
      ['.cb-cage-meaning', '.cb-cage-meaning p', '#quiniela'].map(selector =>
        page.locator(selector).boundingBox(),
      ),
    )
    expect(text!.y).toBeGreaterThanOrEqual(area!.y)
    expect(link!.y + link!.height).toBeLessThanOrEqual(area!.y + area!.height)
  } finally {
    await phone.close()
  }
})
