import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { createReadyRoom, createRoom } from './room-setup'

const search = (page: Page) =>
  page.getByRole('textbox', { name: 'Buscar por nombre', exact: true })
const setupRows = (page: Page) => page.locator('#players-list > div')
const roomRows = (page: Page) => page.getByTestId('player-row')

async function addPlayer(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Nombre *', exact: true }).fill(name)
  await page.getByRole('button', { name: 'Agregar persona' }).click()
}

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
      await expect(host.getByText('3 de 720')).toBeVisible()

      // A hidden name is still taken.
      await host
        .getByRole('textbox', { name: 'Nombre *', exact: true })
        .fill('Mariana Paz')
      await expect(
        host.getByRole('button', { name: 'Agregar persona' }),
      ).toBeDisabled()

      await addPlayer(host, 'Carla')
      await expect(search(host)).toHaveValue('')
      await expect(setupRows(host)).toHaveCount(4)

      await search(host).fill('carla')
      await host.getByRole('button', { name: 'Eliminar persona' }).click()
      await expect(host.getByText('No encontramos ese nombre.')).toBeVisible()
      await expect(host.getByText('3 de 720')).toBeVisible()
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
    await expect(player.getByText('Van a jugar 3 personas')).toBeVisible()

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
    'Live changes and a restart keep what was written',
    async () => {
      await search(player).fill('ana')
      await expect(roomRows(player)).toHaveCount(2)
      await roomRows(player)
        .filter({ hasText: 'Mariana' })
        .getByRole('button')
        .focus()

      // Room setup stays available during a game.
      const lobbyURL = host.url()
      await host.goto(`${lobbyURL}/admin`)
      await setupRows(host)
        .filter({ hasText: 'Ana Núñez' })
        .getByRole('button')
        .click()
      await expect(
        player.getByText('Están preparando la sala. Esta página'),
      ).toHaveCount(0)
      await expect(roomRows(player)).toHaveText([/Mariana Paz/])
      // The focus follows the person, not the position.
      await expect(
        roomRows(player)
          .filter({ hasText: 'Mariana' })
          .getByRole('button'),
      ).toBeFocused()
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
  await host.getByRole('button', { name: 'Reiniciar partida' }).click()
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
  await createReadyRoom(host, 'Narrow search')
  const lobbyPath = new URL(host.url()).pathname
  for (const path of [lobbyPath, `${lobbyPath}/admin`]) {
    await host.setViewportSize({ width: 320, height: 568 })
    await host.goto(`/en${path}`)
    const field = host.getByRole('textbox', {
      name: 'Search by name',
      exact: true,
    })
    await field.fill('a very long name that nobody in this room has')
    await expect(host.getByText("We couldn't find that name.")).toBeVisible()
    expect(
      await host.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320)
    if (path.endsWith('/admin')) {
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
