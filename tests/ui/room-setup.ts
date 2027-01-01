import { Page } from '@playwright/test'
import { firestorePort, projectId } from './environment'
import { expect } from './fixtures'

export const testPlayerNames = {
  host: 'Ana anfitriona',
  player: 'Bruno jugador',
}

export async function createRoom(page: Page, roomName: string) {
  await page.goto('/')
  await page
    .getByRole('textbox', { name: 'Nombre de la sala *', exact: true })
    .fill(roomName)
  await page.getByRole('button', { name: 'Crear sala', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Preparar sala' }),
  ).toBeVisible()
}

export async function addPlayer(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Nombre *', exact: true }).fill(name)
  await page.getByRole('button', { name: 'Agregar persona' }).click()
}

/** From room setup during a game, which only offers to restart it. */
export async function restartFromSetup(page: Page) {
  await expect(
    page.getByRole('heading', { name: 'Hay una partida en curso' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Reiniciar partida' }).click()
  await expect(
    page.getByRole('heading', { name: 'Preparar sala' }),
  ).toBeVisible()
}

export async function configureRoom(
  page: Page,
  { useOnlineCaller = false } = {},
) {
  for (const name of Object.values(testPlayerNames)) {
    await addPlayer(page, name)
  }

  await page
    .getByRole('combobox', { name: 'Dirige el juego', exact: true })
    .selectOption({ label: testPlayerNames.host })
  const onlineCaller = page.getByRole('checkbox', {
    name: 'Usar bolillero online',
  })
  if (useOnlineCaller) {
    await onlineCaller.check()
  } else {
    await onlineCaller.uncheck()
  }
}

export async function startReadyRoom(page: Page) {
  await page
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Información de la sala' }),
  ).toBeVisible()
  await expect(page.getByTestId('player-row')).toHaveCount(2)
}

export async function createReadyRoom(
  page: Page,
  roomName: string,
  options = {},
) {
  await createRoom(page, roomName)
  await configureRoom(page, options)
  await startReadyRoom(page)
}

export async function restartGame(page: Page) {
  await page.locator('#reboot-game:visible').click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cambiar personas u opciones' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Preparar sala' }),
  ).toBeVisible()
}

export const newGameNotice =
  'Empezó otra partida. Estos son tus cartones nuevos.'

export async function replayGame(page: Page) {
  await page.locator('#reboot-game:visible').click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Jugar con las mismas personas' })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

export async function openCards(
  page: Page,
  name: string,
  playButton = 'Jugar',
) {
  await page
    .getByTestId('player-row')
    .filter({ hasText: name })
    .getByRole('button', { name: new RegExp(`^${playButton}`) })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

export async function expectAssignedCards(
  page: Page,
  name: string,
  ticketIds: string[],
) {
  await expect(
    page.getByRole('heading', { name: new RegExp(`Hola ${name},`) }),
  ).toBeVisible()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
  for (const id of ticketIds) {
    await expect(
      page.getByText(`Cartón Nº ${id}`, { exact: true }),
    ).toBeVisible()
  }
  for (const card of await page.getByTestId('bingo-card').all()) {
    await expect(card.getByRole('button')).toHaveCount(15)
  }
}

/** Opens someone's cards and checks that they are the ones the room listed. */
export async function openAssignedCards(page: Page, name: string) {
  const row = page.getByTestId('player-row').filter({ hasText: name })
  await expect(row).toContainText(/Cartones Nº \d+ & \d+/)
  const assigned = (await row.innerText()).match(/Cartones Nº (\d+) & (\d+)/)
  const ticketIds = assigned!.slice(1)
  await openCards(page, name)
  await expectAssignedCards(page, name, ticketIds)

  return ticketIds
}

/** Changes a room in the emulator, from any page of that room. */
export async function setRoomField(page: Page, field: string, value: object) {
  const [, roomId] = page.url().match(/\/room\/([^/?#]+)/)!
  const response = await page.request.patch(
    `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/rooms/${roomId}?updateMask.fieldPaths=${field}`,
    { data: { fields: { [field]: value } } },
  )
  expect(response.ok(), `The emulator accepts ${field}`).toBe(true)
}

export async function countRooms(page: Page, name: string) {
  const response = await page.request.get(
    `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/rooms?pageSize=1000`,
  )
  expect(response.ok()).toBe(true)
  const rooms: { fields: { name: { stringValue: string } } }[] =
    (await response.json()).documents || []
  return rooms.filter(room => room.fields.name.stringValue === name).length
}
