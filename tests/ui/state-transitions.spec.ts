import { Page } from '@playwright/test'
import { withDeniedWrites } from './denied-writes'
import { firestorePort, projectId } from './environment'
import { test, expect } from './fixtures'
import {
  addPlayer,
  configureRoom,
  createReadyRoom,
  createRoom,
  restartFromSetup,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

/** Returns once the page has retried, so it knows that it is offline. */
async function loseConnection(page: Page) {
  let failures = 0
  page.on('requestfailed', request => {
    if (new URL(request.url()).port === String(firestorePort)) failures++
  })
  await page.context().setOffline(true)
  await expect.poll(() => failures).toBeGreaterThan(1)
}

async function openHost(page: Page) {
  await page
    .getByTestId('player-row')
    .filter({ hasText: testPlayerNames.host })
    .getByRole('button', { name: /^Jugar/ })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)
}

for (const online of [false, true]) {
  test(`concurrent hosts retain both ${
    online ? 'online' : 'physical'
  } calls`, async ({ page: first, playerPage: second }) => {
    await createReadyRoom(first, 'Concurrent calls', {
      useOnlineCaller: online,
    })
    await second.goto(first.url())
    await openHost(first)
    await openHost(second)
    const control = (page: Page, number: string) =>
      online
        ? page.getByRole('button', { name: 'Próximo número' })
        : page
            .locator('#ticket-numbers:visible')
            .getByRole('button', { name: number, exact: true })
    await Promise.all([
      control(first, '7').click(),
      control(second, '8').click(),
    ])
    for (const page of [first, second]) {
      await expect(page.getByTestId('called-number')).toHaveCount(2)
      const values = await page.getByTestId('called-number').allTextContents()
      expect(new Set(values).size).toBe(2)
      if (!online) expect(values.sort()).toEqual(['7', '8'])
    }
  })
}

for (const locale of ['es', 'en']) {
  test(`${locale}: denied player deletion preserves the roster and permits retry`, async ({
    page,
    request,
  }) => {
    await createRoom(page, 'Denied removal')
    await configureRoom(page)
    if (locale === 'en') {
      await page
        .getByRole('combobox', { name: 'Idioma', exact: true })
        .selectOption('en')
      await expect(page).toHaveURL(/\/en\/room\//)
      await page.setViewportSize({ width: 390, height: 844 })
    }
    const row = page
      .locator('#players-list .cb-player-row')
      .filter({ hasText: testPlayerNames.player })
    const remove = row.getByRole('button', {
      name: locale === 'en' ? /^Remove / : /^Eliminar a /,
    })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    // The person can be removed once saved; denying writes earlier rejects the add.
    await expect(remove).toBeEnabled()
    await withDeniedWrites(page, request, 'players', async () => {
      await remove.click()
      await expect(
        page.getByRole('alert').filter({
          hasText: locale === 'en' ? "We couldn't remove" : 'No pudimos quitar',
        }),
      ).toBeVisible()
      await expect(row).toBeVisible()
      await expect(remove).toBeEnabled()
      expect(errors).toEqual([])
    })
    await remove.click()
    await expect(row).toHaveCount(0)
    // Absence during a loading/error screen is not a completed deletion.
    await expect(page.locator('#players-list .cb-player-row')).toHaveCount(1)
    await page.reload()
    await expect(page.locator('#players-list .cb-player-row')).toHaveCount(1)
  })

  test(`${locale}: missing room shows its specific message`, async ({
    page,
  }) => {
    await page.goto(`${locale === 'en' ? '/en' : ''}/room/missing-${locale}`)
    await expect(
      page.getByText(
        locale === 'en' ? "This room doesn't exist." : 'La sala no existe.',
      ),
    ).toBeVisible()
  })
}

test('a failed connection keeps loading until the database answers @mobile', async ({
  page,
}) => {
  await createReadyRoom(page, 'Conexión fallida')
  const roomUrl = page.url()
  await openHost(page)
  const cardsUrl = page.url()
  let failing = false
  let failures = 0
  await page.route(
    url => url.port === String(firestorePort),
    route => {
      if (!failing) return route.fallback()
      failures++
      return route.abort('connectionfailed')
    },
  )
  const missingRoom = page.getByText('La sala no existe.')

  for (const [url, answer] of [
    [roomUrl, page.getByRole('heading', { name: 'Información de la sala' })],
    [cardsUrl, page.getByTestId('bingo-card').first()],
    [
      `${roomUrl}/admin`,
      page.getByRole('heading', { name: 'Hay una partida en curso' }),
    ],
    [`${roomUrl}-missing`, missingRoom],
    [`${roomUrl}/missing`, page.getByText('No encontramos a esta persona')],
  ] as const) {
    failing = true
    await page.goto(url, { waitUntil: 'commit' })
    // Only this page counts. When it retries, it knows that it is offline.
    failures = 0
    await expect.poll(() => failures).toBeGreaterThan(1)
    await expect(page.getByText('Cargando...', { exact: true })).toBeVisible()
    await expect(missingRoom).toHaveCount(0)
    failing = false
    await expect(answer).toBeVisible()
  }
})

test('a person not known yet keeps loading without connection in a loaded room', async ({
  page,
}) => {
  await createReadyRoom(page, 'Persona sin conexión')
  await page.goto(`${page.url()}/missing`)
  const missing = page.getByText('No encontramos a esta persona')
  await expect(missing).toBeVisible()
  await page.getByRole('link', { name: 'Volver a la sala' }).click()
  await expect(page.getByTestId('player-row')).toHaveCount(2)

  await loseConnection(page)
  await page.goBack()
  await expect(page.getByText('Cargando...', { exact: true })).toBeVisible()
  await expect(missing).toHaveCount(0)
  await page.context().setOffline(false)
  await expect(missing).toBeVisible()
})

for (const removed of ['room', 'person'] as const) {
  test(`a ${removed} removed while the connection is lost is noticed on reconnection`, async ({
    page,
    request,
  }) => {
    await createReadyRoom(page, 'Conexión perdida')
    await openHost(page)
    const [, roomId, playerId] = new URL(page.url()).pathname
      .slice(1)
      .split('/')
    const cards = page.getByTestId('bingo-card')
    await loseConnection(page)
    const record = removed === 'room' ? roomId : `${roomId}/players/${playerId}`
    const deleted = await request.delete(
      `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/rooms/${record}`,
      { headers: { Authorization: 'Bearer owner' } },
    )
    expect(deleted.ok()).toBeTruthy()
    await expect(cards).toHaveCount(2)

    await page.context().setOffline(false)
    await expect(
      page.getByText(
        removed === 'room'
          ? 'La sala no existe.'
          : 'No encontramos a esta persona',
      ),
    ).toBeVisible()
  })
}

test('replacing the host does not leave the room in preparation', async ({
  page,
}) => {
  const setupRows = page.locator('#players-list .cb-player-row')
  const replaceHost = async (previous: string, next: string) => {
    await addPlayer(page, next)
    await setupRows
      .filter({ hasText: previous })
      .getByRole('button', { name: /^Eliminar a/ })
      .click()
    await expect(setupRows).toHaveCount(2)
    await page
      .getByRole('combobox', { name: 'Dirige el juego', exact: true })
      .selectOption({ label: next })
    await startReadyRoom(page)
    await expect(
      page.getByTestId('player-row').filter({ hasText: next }),
    ).toContainText('Dirige el juego')
  }

  await createRoom(page, 'Cambio de quien dirige')
  await configureRoom(page)
  await test.step('Before the first game', () =>
    replaceHost(testPlayerNames.host, 'Carla'),
  )
  await test.step('After the game started', async () => {
    await page.goBack()
    await restartFromSetup(page)
    await replaceHost('Carla', 'Diego')
  })
})
