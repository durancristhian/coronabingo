import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  addPlayer,
  configureRoom,
  createReadyRoom,
  createRoom,
  openCards,
  restartFromSetup,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

const preparingNotice = 'Están preparando la sala.'
const setupRows = (page: Page) => page.locator('#players-list .cb-player-row')
const roomRows = (page: Page) => page.getByTestId('player-row')
const hostField = (page: Page) =>
  page.getByRole('combobox', { name: 'Dirige el juego', exact: true })
const onlineCaller = (page: Page) =>
  page.getByRole('checkbox', { name: 'Usar bolillero online' })
const startButton = (page: Page) =>
  page.getByRole('button', { name: 'Empezar partida', exact: true })
const saved = (page: Page, count: number) =>
  expect(
    setupRows(page).locator('button:enabled'),
    'Only saved people can be removed',
  ).toHaveCount(count)

async function expectDifferentCards(page: Page, people: number) {
  await expect(roomRows(page)).toHaveCount(people)
  const cards = await roomRows(page)
    .getByText(/^Cartones Nº \d+ & \d+$/)
    .allTextContents()
  expect(new Set(cards).size).toBe(people)
}

/** Hosted updates can reach this device well after its write is confirmed. */
async function delayUpdates(page: Page, delay: number) {
  await page.addInitScript(delay => {
    const { prototype } = XMLHttpRequest
    const { open } = prototype
    const name = 'onreadystatechange'
    const native = Object.getOwnPropertyDescriptor(prototype, name)!
    const updates = new WeakMap<XMLHttpRequest, number>()
    let cuts = 0
    window.addEventListener('silence-updates', () => cuts++)
    prototype.open = function(this: XMLHttpRequest, ...args: unknown[]) {
      if (args[0] === 'GET' && String(args[1]).includes('/Listen/channel')) {
        updates.set(this, cuts)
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
              const openedAfter = updates.get(this)
              if (openedAfter === undefined) return handler.call(this, event)
              if (openedAfter < cuts) {
                document.documentElement.dataset.updatesSilenced = 'true'
                return
              }
              document.documentElement.dataset.updatesDelayed = 'true'
              setTimeout(() => handler.call(this, event), delay)
            },
        )
      },
    })
  }, delay)
}

/** Needs `delayUpdates`. The open connection goes silent, a new one works. */
const silenceUpdates = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event('silence-updates')))

/** Everything the page says from now on, even for a single frame. */
async function recordNotice(page: Page, notice: string) {
  await page.evaluate(notice => {
    const seen = () => {
      if (document.body.textContent?.includes(notice)) {
        document.documentElement.dataset.noticeSeen = 'true'
      }
    }
    new MutationObserver(seen).observe(document.body, {
      characterData: true,
      childList: true,
      subtree: true,
    })
  }, notice)
}

test('starting goes straight to the people, and only who waits sees the notice', async ({
  page,
  playerPage: waiting,
}) => {
  await delayUpdates(page, 500)
  await createRoom(page, 'Inicio sin aviso')
  await configureRoom(page)
  await saved(page, 2)
  await waiting.goto(page.url().replace('/admin', ''))
  await expect(waiting.getByText(preparingNotice)).toBeVisible()

  // The delay depends on how the SDK connects: without it this proves nothing.
  await expect(page.locator('html')).toHaveAttribute('data-updates-delayed')
  await recordNotice(page, preparingNotice)
  await startReadyRoom(page)
  await expect(page.locator('html')).not.toHaveAttribute('data-notice-seen')
  await expect(roomRows(waiting)).toHaveCount(2)
  await expect(waiting.getByText(preparingNotice)).toBeHidden()
})

test('a saved start reaches the host although updates stopped arriving', async ({
  page,
}) => {
  await delayUpdates(page, 0)
  await createRoom(page, 'Inicio sin novedades')
  await configureRoom(page)
  await saved(page, 2)
  await silenceUpdates(page)
  // Firestore alone takes about 45 seconds, more than these checks wait.
  await startReadyRoom(page)
  await expect(page.locator('html')).toHaveAttribute('data-updates-silenced')
})

test('a reload keeps the people, the host and the options', async ({
  page,
  playerPage: otherDevice,
}) => {
  await createRoom(page, 'Sala recargada')
  await otherDevice.goto(page.url())
  await configureRoom(page)
  await page.getByText('Ocultar los significados de los números').click()
  await saved(page, 2)
  // Choices show before they are saved: another device tells when they are.
  await expect(
    otherDevice.getByRole('checkbox', {
      name: 'Ocultar los significados de los números',
    }),
  ).toBeChecked()
  await page.reload()
  await expect(setupRows(page)).toHaveCount(2)
  await expect(hostField(page).locator('option:checked')).toHaveText(
    testPlayerNames.host,
  )
  await expect(onlineCaller(page)).not.toBeChecked()
  await expect(
    page.getByRole('checkbox', {
      name: 'Ocultar los significados de los números',
    }),
  ).toBeChecked()
  await startReadyRoom(page)
})

test('two devices prepare the same room and only one of them starts it', async ({
  page: first,
  playerPage: second,
}) => {
  await createRoom(first, 'Sala entre dos')
  await second.goto(first.url())
  await addPlayer(first, 'Ana')
  await addPlayer(second, 'Bruno')
  await addPlayer(first, 'Carla')
  await addPlayer(second, 'Diego')
  for (const page of [first, second]) await saved(page, 4)

  await hostField(second).selectOption({ label: 'Bruno' })
  await onlineCaller(second).uncheck()
  await expect(hostField(first).locator('option:checked')).toHaveText('Bruno')
  await expect(onlineCaller(first)).not.toBeChecked()

  await setupRows(first)
    .filter({ hasText: 'Bruno' })
    .getByRole('button', { name: /^Eliminar a/ })
    .click()
  await expect(setupRows(second)).toHaveCount(3)
  await expect(hostField(second)).toHaveValue('')
  await expect(startButton(second)).toBeDisabled()

  await hostField(first).selectOption({ label: 'Ana' })
  await expect(startButton(second)).toBeEnabled()
  await Promise.all([startButton(first).click(), startButton(second).click()])

  const closedSetup = 'Hay una partida en curso'
  const lobby = 'Información de la sala'
  const headings = await Promise.all(
    [first, second].map(async page => {
      const heading = page.getByRole('heading', {
        name: new RegExp(`${closedSetup}|${lobby}`),
      })
      await expect(heading).toBeVisible()
      return heading.innerText()
    }),
  )
  expect(headings.sort()).toEqual([closedSetup, lobby].sort())
  const roomPath = new URL(first.url()).pathname.replace(/\/admin$/, '')
  const cards: string[][] = []
  for (const page of [first, second]) {
    await page.goto(roomPath)
    await expectDifferentCards(page, 3)
    cards.push(await roomRows(page).allTextContents())
  }
  expect(cards[0]).toEqual(cards[1])
})

test('adding someone while another device starts never leaves half a player', async ({
  page: first,
  playerPage: second,
}) => {
  await createRoom(first, 'Sala apurada')
  await configureRoom(first)
  await second.goto(first.url())
  await saved(second, 2)
  await second
    .getByRole('textbox', { name: 'Nombre *', exact: true })
    .fill('Carla')
  await Promise.all([
    startButton(first).click(),
    second.getByRole('button', { name: 'Agregar persona' }).click(),
  ])
  await expect(
    first.getByRole('heading', { name: 'Información de la sala' }),
  ).toBeVisible()
  await expect(
    second.getByRole('heading', { name: 'Hay una partida en curso' }),
  ).toBeVisible()
  // Everyone listed can play, whether Carla arrived in time or not.
  const people = await roomRows(first).count()
  await expectDifferentCards(first, people)
  // Left out, she either has a notice or is waiting for the next game.
  await restartFromSetup(second)
  await expect(
    second
      .getByText('No pudimos agregar a: Carla.')
      .or(setupRows(second).filter({ hasText: 'Carla' })),
  ).toBeVisible()
})

test('a game in progress closes the setup and a restart brings players back', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Sala en juego')
  await player.goto(host.url())
  await openCards(player, testPlayerNames.player)
  const playerURL = player.url()

  await host.goBack()
  await expect(
    host.getByRole('heading', { name: 'Hay una partida en curso' }),
  ).toBeVisible()
  await expect(startButton(host)).toHaveCount(0)
  await host.getByRole('button', { name: 'Volver a la sala' }).click()
  await expect(roomRows(host)).toHaveCount(2)
  await expect(player.getByTestId('bingo-card')).toHaveCount(2)

  await host.goBack()
  await restartFromSetup(host)
  await expect(
    player.getByText('Cuando empiece la partida, vas a ver aquí tus cartones.'),
  ).toBeVisible()
  await addPlayer(host, 'Carla')
  await saved(host, 3)
  await startButton(host).click()
  await expectDifferentCards(host, 3)
  // The player did nothing: same link, new cards.
  await expect(player.getByTestId('bingo-card')).toHaveCount(2)
  expect(player.url()).toBe(playerURL)
})

test('without connection nobody is lost in silence', async ({
  context,
  page,
}) => {
  await createRoom(page, 'Sala sin conexión')
  await addPlayer(page, 'Ana')
  await saved(page, 1)
  await context.setOffline(true)
  await addPlayer(page, 'Bruno')
  await expect(setupRows(page)).toHaveCount(2)
  await expect(page.getByText('Guardando...')).toBeVisible()
  await expect(page.getByText('No pudimos agregar a: Bruno.')).toBeVisible({
    timeout: 30_000,
  })
  await expect(setupRows(page)).toHaveCount(1)
  await context.setOffline(false)
  // The name is back in the field, ready to try again.
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await saved(page, 2)
  await page.reload()
  await expect(setupRows(page)).toHaveCount(2)
})
