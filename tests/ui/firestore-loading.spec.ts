import { Route } from '@playwright/test'
import { test, expect } from './fixtures'
import { readAnalyticsEvents } from './analytics'
import { countRooms } from './room-setup'

const copy = {
  es: {
    path: '/',
    name: 'Nombre de la sala *',
    submit: 'Crear sala',
    saving: 'Creando sala...',
    error: 'No pudimos crear la sala. Intenta de nuevo.',
    setup: 'Preparar sala',
  },
  en: {
    path: '/en',
    name: 'Room name *',
    submit: 'Create room',
    saving: 'Creating room...',
    error: "We couldn't create the room. Try again.",
    setup: 'Set up room',
  },
}

for (const locale of ['es', 'en'] as const) {
  for (const mode of ['fast', 'slow', 'failure'] as const) {
    test(`Firestore loads on intent and creates once: ${locale}, ${mode}`, async ({
      page,
    }) => {
      const labels = copy[locale]
      const roomName = `PERF-10 ${locale} ${mode}`
      const sdkRequests: string[] = []
      // Firestore's regular-expression engine, left out in next.config.js.
      const regexEngine: string[] = []
      let release!: () => void
      const held = new Promise<void>(resolve => {
        release = resolve
      })
      let delivered = false
      // Inspect the actual script, avoiding assumptions about chunk names or IDs.
      const inspect = async (route: Route) => {
        const response = await route.fetch()
        const body = await response.text()
        if (body.includes('error parsing regexp')) {
          regexEngine.push(new URL(route.request().url()).pathname)
        }
        if (body.includes('Could not reach Cloud Firestore backend.')) {
          sdkRequests.push(new URL(route.request().url()).pathname)
          if (sdkRequests.length === 1 && mode !== 'fast') {
            await held
            if (mode === 'failure') {
              await route.abort('failed')
              return
            }
          }
          await route.fulfill({ response })
          delivered = true
          return
        }
        await route.fulfill({ response })
      }
      let inspecting = true
      const inspections: Promise<void>[] = []
      await page.route('**/_next/static/chunks/**', route => {
        if (!inspecting) return route.fallback()
        const inspection = inspect(route)
        inspections.push(inspection)
        return inspection
      })

      await page.goto(labels.path)
      const name = page.getByRole('textbox', { name: labels.name, exact: true })
      await expect(name).toBeEnabled()
      // Include a settled idle window to catch eager loading after hydration.
      await page.waitForTimeout(750)
      expect(sdkRequests).toEqual([])
      await name.fill(roomName)
      await expect.poll(() => sdkRequests.length).toBe(1)
      if (mode === 'fast') await expect.poll(() => delivered).toBe(true)

      await page
        .getByRole('button', { name: labels.submit, exact: true })
        .click()
      if (mode !== 'fast') {
        await expect(name).toBeDisabled()
        await expect(
          page.getByText(labels.saving, { exact: true }),
        ).toBeVisible()
        // Repeated events while the download is pending must share one creation.
        await name.locator('xpath=ancestor::form').evaluate(form => {
          form.dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
          )
          form.dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
          )
        })
        await page.waitForTimeout(750)
        expect(sdkRequests).toHaveLength(1)
        release()
      }
      if (mode === 'failure') {
        await expect(
          page.getByText(labels.error, { exact: true }),
        ).toBeVisible()
        await expect(name).toBeEnabled()
        await expect(name).toHaveValue(roomName)
        await page
          .getByRole('button', { name: labels.submit, exact: true })
          .click()
      }
      await expect(
        page.getByRole('heading', { name: labels.setup, exact: true }),
      ).toBeVisible()
      // Room setup keeps downloading the next screen. An inspection still running
      // when the test ends would fail it, or the next one.
      inspecting = false
      await Promise.all(inspections)
      expect(regexEngine).toHaveLength(0)
      expect(await countRooms(page, roomName)).toBe(1)
      expect(await readAnalyticsEvents(page, 'room_created')).toHaveLength(1)
    })
  }
}
