import { readFileSync } from 'node:fs'
import { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { firestorePort, projectId } from './environment'
import {
  addPlayer,
  configureRoom,
  createReadyRoom,
  createRoom,
  restartFromSetup,
  startReadyRoom,
  testPlayerNames,
} from './room-setup'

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
    const rules = readFileSync('tests/ui/firestore.rules', 'utf8')
    const denied = rules.replace(
      'match /players/{playerId} {\n        allow read, write: if true;',
      'match /players/{playerId} {\n        allow read: if true;\n        allow write: if false;',
    )
    const rulesURL = `http://127.0.0.1:${firestorePort}/emulator/v1/projects/${projectId}:securityRules`
    const setRules = async (content: string) => {
      const response = await request.put(rulesURL, {
        data: { rules: { files: [{ name: 'firestore.rules', content }] } },
      })
      expect(response.ok()).toBeTruthy()
    }
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    // The person can be removed once saved; denying writes earlier rejects the add.
    await expect(remove).toBeEnabled()
    try {
      await setRules(denied)
      await remove.click()
      await expect(
        page.getByRole('alert').filter({
          hasText: locale === 'en' ? "We couldn't remove" : 'No pudimos quitar',
        }),
      ).toBeVisible()
      await expect(row).toBeVisible()
      await expect(remove).toBeEnabled()
      expect(errors).toEqual([])
    } finally {
      await setRules(rules)
    }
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
