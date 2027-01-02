import { Locator, Page } from '@playwright/test'
import tickets from '../../public/tickets-v2.json'
import { readAnalyticsEvents } from './analytics'
import { withDeniedWrites } from './denied-writes'
import { expect, expectNoHorizontalOverflow, test } from './fixtures'
import {
  addPlayer,
  configureRoom,
  createReadyRoom,
  createRoom,
  openCards,
  replayGame,
  setRoomField,
  testPlayerNames,
} from './room-setup'

const { host: ana, player: bruno } = testPlayerNames

/** The cards on the page, each one as its three rows. */
async function readCards(page: Page) {
  const names = await page
    .getByTestId('bingo-card')
    .locator('p')
    .allInnerTexts()
  return names.map(name => {
    const numbers = tickets[Number(name.match(/\d+/)![0]) - 1]
    return [0, 9, 18].map(start =>
      numbers
        .slice(start, start + 9)
        .filter((number): number is number => number !== null),
    )
  })
}

/** In the order they are called. */
const call = (page: Page, numbers: number[]) =>
  setRoomField(page, 'selectedNumbers', {
    arrayValue: {
      values: [...numbers].reverse().map(integerValue => ({ integerValue })),
    },
  })

const expectCalled = (page: Page, count: number) =>
  expect(page.getByTestId('called-number')).toHaveCount(count)

const without = (numbers: number[], ...others: number[][]) =>
  numbers.filter(number => !others.flat().includes(number))

const markOne = (page: Page) =>
  page
    .getByTestId('bingo-card')
    .first()
    .getByRole('button')
    .first()
    .click()

const line = (page: Page) => page.locator('#claim-line')
const bingo = (page: Page) => page.locator('#claim-bingo')
const near = (page: Page) => page.locator('#near-line')
const nearBingo = (page: Page) => page.locator('#near-bingo')
/** What the buttons answered, only to this person. */
const answer = (page: Page) => page.locator('[role=status] .cb-message')
/** One that is leaving stays in the page for a moment. */
const toast = (page: Page): Locator =>
  page.locator('[data-sonner-toast][data-removed=false]')

async function openGame(host: Page, player: Page, others: string[] = []) {
  await createRoom(host, 'Cantar')
  for (const name of others) await addPlayer(host, name)
  await configureRoom(host, { useOnlineCaller: true })
  await host.getByRole('button', { name: 'Empezar partida' }).click()
  await expect(host.getByTestId('player-row')).toHaveCount(2 + others.length)
  const lobby = host.url()
  await openCards(host, ana)
  await player.goto(lobby)
  await openCards(player, bruno)
  return lobby
}

test('a player claims the line and it closes with the next number @mobile', async ({
  page: host,
  playerPage: player,
}) => {
  await openGame(host, player)
  const [[row], [otherRow]] = await readCards(player)
  const hostNumbers = (await readCards(host)).flat(2)
  const last = row[4]

  await line(player).click()
  await expect(answer(player)).toContainText(
    'Todavía no. A tu fila más completa le faltan 5 números.',
  )
  await call(host, row.slice(0, 4))
  await expectCalled(player, 4)
  await expect(player.getByText(/Todavía no/)).toHaveCount(0)
  await line(player).click()
  await expect(answer(player)).toContainText(
    `A tu fila más completa le falta el ${last}.`,
  )
  // Nobody marked yet: the room may list people who never came.
  await expect(near(host)).toContainText(
    'a nadie más le falta 1 número todavía.',
  )
  await expect(nearBingo(host)).toHaveCount(0)
  await markOne(player)
  await expect(near(host)).toContainText('a 1 persona le falta 1 número.')

  await call(host, row)
  await expect(near(host)).toContainText('ya puede cantarla')
  await expect(near(host)).toContainText(bruno)
  await expect(player.getByText('Solo tú ves esta tarjeta.')).toHaveCount(0)

  await line(player).click()
  for (const page of [host, player]) {
    await expect(toast(page)).toContainText(`¡${bruno} cantó línea!`)
    await expect(toast(page).locator('li')).toHaveText(row.map(String))
    await expect(page.getByText(`${bruno} cantó línea`).last()).toBeVisible()
    await expectNoHorizontalOverflow(page)
  }
  await expect(line(player)).toHaveAttribute('aria-disabled', 'true')
  await expect(player.getByText('Ya la cantaste')).toBeVisible()
  await expect(line(host)).toHaveText('¡Yo también!')
  await line(host).click()
  await expect(host.getByText(/Todavía no\. A tu fila/)).toBeVisible()
  await expect(near(host)).toContainText('la cantó')
  await expect(host.locator('#announce-line')).toHaveCount(0)

  const [next] = without(otherRow, row, hostNumbers).concat(
    without(
      Array.from({ length: 90 }, (_, index) => index + 1),
      row,
    ),
  )
  await call(host, [...row, next])
  await expect(host.getByText('Ya se cantó')).toBeVisible()
  await expect(line(host)).toHaveAttribute('aria-disabled', 'true')
  await expect(line(host)).toHaveText('¡Línea!')
  await expect(toast(player)).toHaveCount(0, { timeout: 12000 })

  const claims = await readAnalyticsEvents(player, 'prize_claimed')
  expect(claims.map(({ eventParams }) => eventParams)).toEqual(
    ['not_yet', 'not_yet', 'won'].map(result => ({
      claimed_by: 'player',
      play_number: 1,
      prize: 'line',
      result,
      schema_version: 'v1',
      ui_language: 'es',
    })),
  )
  expect(JSON.stringify(claims)).not.toContain(bruno)
})

test('the host announces who won, in the order of the numbers @mobile', async ({
  page: host,
  playerPage: player,
  context,
}) => {
  const lobby = await openGame(host, player, ['Carla'])
  const carla = await context.newPage()
  await carla.goto(lobby)
  await openCards(carla, 'Carla')
  const [[first]] = await readCards(player)
  const [[second]] = await readCards(carla)
  await markOne(player)
  await markOne(carla)

  const called = [...first, ...without(second, first)]
  await call(host, called)
  const isTie = called[called.length - 1] === first[4]
  expect(isTie).toBe(false)
  await expect(near(host)).toContainText('ya pueden cantarla')
  await expect(near(host).locator('li')).toHaveText([bruno, 'Carla'])

  await host.locator('#announce-line').click()
  const dialog = host.getByRole('dialog')
  await expect(dialog).toContainText('¿Quién ganó la línea?')
  await expect(dialog.locator('legend')).toHaveText([
    /que salió primero/,
    new RegExp(`Con el ${called[called.length - 1]}$`),
  ])
  await expect(dialog.getByRole('checkbox', { checked: true })).toHaveCount(0)
  const announce = host.getByRole('button', { name: 'Anunciar a la sala' })
  await announce.click()
  await expect(dialog.getByRole('alert')).toContainText(
    'Marca al menos a una persona.',
  )
  await dialog.getByRole('checkbox', { name: 'Carla' }).check()
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await withDeniedWrites(host, host.request, 'room', async () => {
    await announce.click()
    await expect(dialog.getByRole('alert')).toContainText(
      'No pudimos anunciarlo.',
    )
  })
  await expect(toast(player)).toHaveCount(0)
  await announce.click()
  await expect(dialog).toHaveCount(0)
  await expect(toast(player)).toContainText('¡Carla cantó línea!')
  await expect(line(carla)).toHaveAttribute('aria-disabled', 'true')

  // The other one is still there, and the notice replaces the first.
  await expect(near(host)).toContainText('También puede cantarla')
  await host.locator('#announce-line').click()
  await expect(dialog).toContainText(`¿Anunciar que ${bruno} tiene línea?`)
  await announce.click()
  await expect(
    toast(player).filter({ hasText: '¡Línea compartida!' }),
  ).toBeVisible()
  await expect(toast(player)).toHaveCount(1)
  await expect(toast(player)).toContainText('Carla')
  await expect(toast(player)).toContainText(bruno)
  await expect(toast(player).locator('li')).toHaveCount(10)
})

test('bingo ends the line, tells everyone to wait and leads to another game', async ({
  page: host,
  playerPage: player,
}) => {
  await openGame(host, player)
  const [card] = await readCards(player)
  await markOne(player)
  const numbers = card.flat()
  await call(host, numbers.slice(0, 14))
  await expect(nearBingo(host)).toContainText('a 1 persona le falta 1 número.')
  await call(host, numbers)
  await expect(nearBingo(host)).toContainText('ya puede cantarlo')
  await expectCalled(player, numbers.length)
  // Red while it would delete a game that is still going.
  const tool = host.locator('#reboot-game:visible')
  await expect(tool).toHaveClass(/cb-button--red/)

  await bingo(player).click()
  await expect(toast(host)).toContainText(`¡${bruno} cantó bingo!`)
  await expect(toast(player)).toContainText(`¡${bruno} cantó bingo!`)
  await expect(toast(player).locator('li')).toHaveCount(0)
  await expect(player.getByText('Terminó con el bingo')).toBeVisible()
  await expect(
    host.getByRole('heading', { name: 'Quiénes ganaron' }),
  ).toBeVisible()
  await expect(near(host)).toHaveCount(0)
  await expect(tool).toHaveClass(/cb-button--green/)

  // Closing the news leaves the message that lasts.
  await toast(player)
    .getByRole('button', { name: 'Cerrar' })
    .click()
  await expect(toast(player)).toContainText('¿Otra partida?')
  await expect(toast(host)).toHaveCount(0, { timeout: 12000 })
  await player.reload()
  await expect(toast(player)).toHaveCount(1)
  await expect(toast(player)).toContainText('Quien dirige está decidiendo.')

  await host.locator('#next-game').click()
  await expect(host.getByRole('dialog')).not.toContainText('¿Alguien cantó')
  await host.locator('#close-modal').click()
  await replayGame(host)
  for (const page of [host, player]) {
    await expect(page.getByText('¿Otra partida?')).toHaveCount(0)
    await expect(page.getByText(/cantó bingo/)).toHaveCount(0)
    await expect(bingo(page)).not.toHaveAttribute('aria-disabled', 'true')
  }
})

test('a claim that is not saved says so and can be repeated', async ({
  page: host,
  playerPage: player,
}) => {
  await openGame(host, player)
  const [[row]] = await readCards(player)
  await call(host, row)
  await expectCalled(player, 5)
  await withDeniedWrites(player, player.request, 'room', async () => {
    await line(player).click()
    await expect(answer(player)).toContainText(
      'No pudimos comprobar tu cartón.',
    )
  })
  await expect(toast(host)).toHaveCount(0)
  await line(player).click()
  await expect(toast(host)).toContainText(`¡${bruno} cantó línea!`)
})

test('the option is on in new rooms and can be turned off', async ({
  page: host,
}) => {
  await createRoom(host, 'Sin botones')
  await configureRoom(host)
  const option = host.getByRole('checkbox', {
    name: 'Cantar línea y bingo con un botón',
  })
  await expect(option).toBeChecked()
  await option.uncheck()
  await host.getByRole('button', { name: 'Empezar partida' }).click()
  await expect(host.getByTestId('player-row')).toHaveCount(2)
  await openCards(host, ana)
  await expect(line(host)).toHaveCount(0)
  await expect(host.getByText('Cerca de ganar')).toHaveCount(0)
})

test('claiming with a button stops being new after six months', async ({
  page: host,
}) => {
  const option = host.locator('label[for=prize-claims]')
  await host.clock.setFixedTime('2027-06-30T12:00:00Z')
  await createRoom(host, 'Novedad')
  await expect(option).toHaveText('Cantar línea y bingo con un botón Nuevo')
  await host.clock.setFixedTime('2027-07-01T12:00:00Z')
  await host.reload()
  await expect(option).toHaveText('Cantar línea y bingo con un botón')
})

test('the host of a physical draw has the same card', async ({
  page: host,
}) => {
  await createReadyRoom(host, 'Bolillero propio')
  await openCards(host, ana)
  await expect(host.getByText('Cerca de ganar')).toBeVisible()
  const [[row]] = await readCards(host)
  await call(host, row)
  // The host's own card is a surprise too.
  await expectCalled(host, 5)
  await expect(near(host)).toContainText('a nadie más')
  await line(host).click()
  await expect(toast(host)).toContainText(`¡${ana} cantó línea!`)
})

test('removing a number that gave a prize warns the host and then the room @mobile', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Bolillero propio')
  await player.goto(host.url())
  await openCards(host, ana)
  await openCards(player, bruno)
  const [[row]] = await readCards(player)
  const [other] = without(
    Array.from({ length: 90 }, (_, index) => index + 1),
    row,
  )
  await call(host, [...row, other])
  await expectCalled(player, 6)
  await line(player).click()
  await expect(toast(host)).toContainText(`¡${bruno} cantó línea!`)

  const cell = (number: number) =>
    host
      .locator('#ticket-numbers')
      .getByRole('button', { name: String(number), exact: true })
  const question = host.getByRole('dialog')
  await cell(other).click()
  await expect(question).not.toContainText('dejará de valer')
  await host.keyboard.press('Escape')

  await cell(row[0]).click()
  await expect(question).toHaveAccessibleDescription(
    new RegExp(
      `La línea de ${bruno} dejará de valer y se podrá volver a cantar\\.`,
    ),
  )
  await expectNoHorizontalOverflow(host)
  await host.locator('#remove-number').click()
  for (const page of [host, player]) {
    await expect(
      toast(page).filter({ hasText: `La línea de ${bruno} ya no vale` }),
    ).toBeVisible()
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText(
      `Se quitó el ${row[0]}. Ya se puede volver a cantar.`,
    )
    await expect(line(page)).not.toHaveAttribute('aria-disabled', 'true')
    await expectNoHorizontalOverflow(page)
  }

  await cell(row[0]).click()
  await expect(
    toast(player).filter({ hasText: `¡${bruno} cantó línea!` }),
  ).toBeVisible()
  await expect(line(host)).toHaveAttribute('aria-disabled', 'true')
})
