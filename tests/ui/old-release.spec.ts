import { Page } from '@playwright/test'
import { readAnalyticsEvents } from './analytics'
import { firestorePort, projectId } from './environment'
import { test, expect } from './fixtures'

const copy = {
  es: {
    path: '/',
    name: 'Nombre de la sala *',
    submit: 'Crear sala',
    error: 'No pudimos crear la sala. Intenta de nuevo.',
    setup: 'Preparar sala',
    tutorial: 'Ver tutorial',
    retry: 'Reintentar',
  },
  en: {
    path: '/en',
    name: 'Room name *',
    submit: 'Create room',
    error: "We couldn't create the room. Try again.",
    setup: 'Set up room',
    tutorial: 'Watch tutorial',
    retry: 'Try again',
  },
}

const nameField = (page: Page, locale: 'es' | 'en') =>
  page.getByRole('textbox', { name: copy[locale].name, exact: true })

const submit = (page: Page, locale: 'es' | 'en') =>
  page.getByRole('button', { name: copy[locale].submit, exact: true }).click()

// Answers like a server that replaced the release this tab was opened with:
// the files loaded on demand and the build's own manifest are gone. A document
// request gets the new release, unless its files are missing too.
async function replaceRelease(
  page: Page,
  onDemandCode: string,
  newReleaseWorks = true,
) {
  const release = { replaced: true, documents: 0 }
  await page.route('**/*', async route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (request.isNavigationRequest()) {
      release.documents += 1
      if (newReleaseWorks) release.replaced = false
      return route.fallback()
    }
    if (!release.replaced) return route.fallback()
    if (pathname.endsWith('/_buildManifest.js')) {
      return route.fulfill({ status: 404, body: '' })
    }
    if (!pathname.startsWith('/_next/static/chunks/')) return route.fallback()
    // Inspect the actual script, avoiding assumptions about chunk names or IDs.
    const response = await route.fetch()
    if ((await response.text()).includes(onDemandCode)) {
      return route.fulfill({ status: 404, body: '' })
    }
    return route.fulfill({ response })
  })
  return release
}

const firestoreCode = 'Could not reach Cloud Firestore backend.'

async function countRooms(page: Page, name: string) {
  const response = await page.request.get(
    `http://127.0.0.1:${firestorePort}/v1/projects/${projectId}/databases/(default)/documents/rooms?pageSize=1000`,
  )
  expect(response.ok()).toBe(true)
  const rooms: { fields: { name: { stringValue: string } } }[] =
    (await response.json()).documents || []
  return rooms.filter(room => room.fields.name.stringValue === name).length
}

for (const locale of ['es', 'en'] as const) {
  test(`creates the room from a home page opened before a release: ${locale}`, async ({
    page,
  }) => {
    const roomName = `Old home ${locale}`
    await page.goto(copy[locale].path)
    await page.waitForLoadState('load')
    const release = await replaceRelease(page, firestoreCode)

    await nameField(page, locale).fill(roomName)
    await submit(page, locale)

    await expect(
      page.getByRole('heading', { name: copy[locale].setup, exact: true }),
    ).toBeVisible()
    expect(release.documents).toBe(1)
    expect(await countRooms(page, roomName)).toBe(1)
    expect(
      (await readAnalyticsEvents(page)).filter(
        event => event.eventName === 'room_created',
      ),
    ).toHaveLength(1)

    // The pending room is used once: going home again starts empty.
    await page.goto(copy[locale].path)
    await expect(nameField(page, locale)).toHaveValue('')
    await expect(nameField(page, locale)).toBeEnabled()
  })
}

test('reloads once and shows the error when the new release fails too', async ({
  page,
}) => {
  await page.goto('/')
  await page.waitForLoadState('load')
  const release = await replaceRelease(page, firestoreCode, false)

  await nameField(page, 'es').fill('Without files')
  await submit(page, 'es')

  await expect(page.getByText(copy.es.error, { exact: true })).toBeVisible()
  // Allow time for an unwanted second reload.
  await page.waitForTimeout(1500)
  expect(release.documents).toBe(1)
  await expect(nameField(page, 'es')).toHaveValue('Without files')
  await expect(nameField(page, 'es')).toBeEnabled()
})

test('without a connection it keeps the page, shows the error and can retry', async ({
  context,
  page,
}) => {
  await page.goto('/')
  await page.waitForLoadState('load')
  let documents = 0
  page.on('request', request => {
    if (request.isNavigationRequest()) documents += 1
  })
  await context.setOffline(true)

  await nameField(page, 'es').fill('Offline')
  await submit(page, 'es')
  await expect(page.getByText(copy.es.error, { exact: true })).toBeVisible()
  await expect(nameField(page, 'es')).toHaveValue('Offline')
  expect(documents).toBe(0)

  await context.setOffline(false)
  await submit(page, 'es')
  await expect(
    page.getByRole('heading', { name: copy.es.setup, exact: true }),
  ).toBeVisible()
  expect(await countRooms(page, 'Offline')).toBe(1)
})

for (const locale of ['es', 'en'] as const) {
  test(`retrying the tutorial recovers a home page opened before a release: ${locale}`, async ({
    page,
  }) => {
    await page.goto(copy[locale].path)
    await page.waitForLoadState('load')
    const release = await replaceRelease(page, 'cb-tutorial-video')
    const open = page.getByRole('button', { name: copy[locale].tutorial })
    const dialog = page.getByRole('dialog')

    await open.click()
    await dialog.getByRole('button', { name: copy[locale].retry }).click()
    await expect(dialog).toBeHidden()
    expect(release.documents).toBe(1)
    // The button is in the served HTML before it responds to clicks.
    await page.waitForLoadState('load')

    await open.click()
    await expect(dialog.locator('video')).toBeVisible()
  })
}
