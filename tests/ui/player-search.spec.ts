import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  addPlayer,
  configureRoom,
  createReadyRoom,
  createRoom,
  restartFromSetup,
} from './room-setup'

const search = (page: Page) =>
  page.getByRole('textbox', { name: 'Buscar por nombre', exact: true })
const setupRows = (page: Page) => page.locator('#players-list .cb-player-row')
const roomRows = (page: Page) => page.getByTestId('player-row')
const count = (page: Page, people: number) =>
  page.getByRole('heading', { name: `Van a jugar ${people} personas` })

async function chooseHost(page: Page, name: string) {
  await page
    .getByRole('combobox', { name: 'Dirige el juego', exact: true })
    .selectOption({ label: name })
}

test('searching filters both lists without changing the room', async ({
  page: host,
  playerPage: player,
}) => {
  await createRoom(host, 'Sala con buscador')
  await expect(search(host)).toHaveCount(0)
  for (const name of ['Ana Núñez', 'Bruno', 'Mariana Paz']) {
    await addPlayer(host, name)
  }
  await chooseHost(host, 'Ana Núñez')

  await test.step(
    'Room setup keeps the full list behind the filter',
    async () => {
      await search(host).fill('bruno')
      await search(host).press('Enter')
      await expect(setupRows(host)).toHaveText([/Bruno/])
      await expect(count(host, 3)).toBeVisible()

      // A hidden name is still taken.
      await addPlayer(host, 'Mariana Paz')
      const name = host.getByRole('textbox', { name: 'Nombre *', exact: true })
      await expect(name).toBeFocused()
      await expect(name).toHaveAccessibleDescription(
        'Ese nombre ya está en la lista. Escribe otro.',
      )
      await expect(count(host, 3)).toBeVisible()

      await name.fill('Carla')
      await expect(name).toHaveAccessibleDescription('')
      await name.press('Enter')
      await expect(name).toBeFocused()
      await expect(search(host)).toHaveValue('')
      await expect(setupRows(host)).toHaveCount(4)

      await search(host).fill('carla')
      await host.getByRole('button', { name: /^Eliminar a/ }).click()
      await expect(host.getByText('No encontramos ese nombre.')).toBeVisible()
      await expect(count(host, 3)).toBeVisible()
      await expect(search(host)).toHaveValue('carla')
    },
  )

  await test.step('Starting with a filter gives everyone cards', async () => {
    await search(host).fill('bruno')
    await host
      .getByRole('button', { name: 'Empezar partida', exact: true })
      .click()
    await expect(roomRows(host)).toHaveCount(3)
    await expect(search(host)).toHaveValue('')
    for (const row of await roomRows(host).all()) {
      await expect(row).toContainText(/Cartones Nº \d+ & \d+/)
    }
  })

  await test.step('The room finds a name and clears the search', async () => {
    await player.goto(host.url())
    await search(player).fill('nunez')
    await expect(roomRows(player)).toHaveText([/Ana Núñez.*Dirige el juego/])
    await expect(player.getByText('1 resultado', { exact: true })).toBeVisible()
    await expect(count(player, 3)).toBeVisible()

    await player.getByRole('button', { name: 'Borrar búsqueda' }).click()
    await expect(search(player)).toBeFocused()
    await expect(search(player)).toHaveValue('')
    await expect(roomRows(player)).toHaveCount(3)

    await search(player).fill('xyz')
    await expect(roomRows(player)).toHaveCount(0)
    await search(player).press('Escape')
    await expect(roomRows(player)).toHaveCount(3)
  })

  await test.step('A filtered row keeps its number and its cards', async () => {
    await search(player).fill('paz mariana')
    await expect(roomRows(player)).toHaveCount(1)
    await player.locator('#play3').click()
    await expect(player.getByTestId('bingo-card')).toHaveCount(2)
    await expect(player.getByText('Mariana Paz').first()).toBeVisible()
    await player.goBack()
    await expect(roomRows(player)).toHaveCount(3)
    await expect(search(player)).toHaveValue('')
  })

  await test.step(
    'A restart with one person less keeps what was written',
    async () => {
      await search(player).fill('ana')
      await expect(roomRows(player)).toHaveCount(2)

      const lobbyURL = host.url()
      await host.goto(`${lobbyURL}/admin`)
      await restartFromSetup(host)
      await setupRows(host)
        .filter({ hasText: 'Ana Núñez' })
        .getByRole('button')
        .click()
      await expect(setupRows(host)).toHaveCount(2)
      await chooseHost(host, 'Bruno')
      await host
        .getByRole('button', { name: 'Empezar partida', exact: true })
        .click()
      await expect(roomRows(player)).toHaveText([/Mariana Paz/])
      await expect(search(player)).toHaveValue('ana')
    },
  )
})

test('a restart hides the search and gives it back with its text', async ({
  page: host,
  playerPage: player,
}) => {
  await createReadyRoom(host, 'Sala que se reinicia')
  await player.goto(host.url())
  await search(player).fill('bruno')
  await expect(roomRows(player)).toHaveCount(1)

  await roomRows(host)
    .filter({ hasText: 'Ana' })
    .getByRole('button')
    .click()
  await host.getByRole('button', { name: 'Jugar otra partida' }).click()
  await host.locator('#confirm').click()
  await expect(player.getByText('Están preparando la sala.')).toBeVisible()
  await expect(search(player)).toHaveCount(0)

  // Writing a comment during the wait still wins the focus.
  const comment = player.getByRole('textbox', {
    name: '¿Qué cambiarías de Coronabingo?',
  })
  await comment.fill('Hola')
  await host
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(search(player)).toHaveValue('bruno')
  await expect(roomRows(player)).toHaveText([/Bruno/])
  await expect(comment).toBeFocused()
})

test('en: the lists fit a narrow phone and the clear button is easy to tap', async ({
  page: host,
}) => {
  await createRoom(host, 'Narrow search')
  await configureRoom(host)
  await host.setViewportSize({ width: 320, height: 568 })
  await host
    .getByRole('combobox', { name: 'Idioma', exact: true })
    .selectOption('en')
  await expect(host).toHaveURL(/\/en\/room\//)
  for (const page of ['setup', 'lobby']) {
    if (page === 'lobby') {
      await host.getByRole('button', { name: 'Start game' }).click()
      await expect(roomRows(host)).toHaveCount(2)
    }
    const field = host.getByRole('textbox', {
      name: 'Search by name',
      exact: true,
    })
    await field.fill('a very long name that nobody in this room has')
    await expect(host.getByText("We couldn't find that name.")).toBeVisible()
    expect(
      await host.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320)
    if (page === 'setup') {
      const add = await host.locator('#add-player').boundingBox()
      const column = await field.boundingBox()
      if (!add || !column) throw new Error('Setup fields are missing')
      expect(add.x + add.width).toBeLessThanOrEqual(column.x + column.width)
    }
    const clear = host.getByRole('button', { name: 'Clear search' })
    const bounds = await clear.boundingBox()
    expect(bounds?.width).toBeGreaterThanOrEqual(44)
    expect(bounds?.height).toBeGreaterThanOrEqual(44)
    await clear.click()
    await field.fill('a')
    await expect(host.getByText('2 results', { exact: true })).toBeVisible()
  }
})
