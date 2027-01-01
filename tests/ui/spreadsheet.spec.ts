import { stat } from 'node:fs/promises'
import { Page, Route } from '@playwright/test'
import { readAnalyticsEvents } from './analytics'
import { test, expect } from './fixtures'
import { configureRoom, createReadyRoom, createRoom } from './room-setup'

const roomName = 'Sala de exportación'
const downloadButton = (page: Page, name = 'Descargar planilla') =>
  page.getByRole('button', { name, exact: true })
const playerRows = (page: Page) => page.getByTestId('player-row')

test('only the browser that prepared the room offers the spreadsheet @mobile', async ({
  page: host,
  playerPage: guest,
}) => {
  await createReadyRoom(host, roomName)
  const roomUrl = host.url()
  await expect(downloadButton(host)).toBeVisible()
  await host.reload()
  await expect(downloadButton(host)).toBeVisible()

  await test.step(
    'It fits the narrowest screen in both languages',
    async () => {
      await host.setViewportSize({ width: 320, height: 568 })
      for (const [url, name] of [
        [roomUrl, 'Descargar planilla'],
        [roomUrl.replace(/\/(es\/)?room\//, '/en/room/'), 'Download'],
      ]) {
        await host.goto(url)
        const button = downloadButton(host, name)
        await expect(button).toBeVisible()
        expect(
          await button.evaluate(
            element =>
              element.scrollHeight <= element.clientHeight &&
              document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true)
      }
      await host.goto(roomUrl)
    },
  )

  await test.step('A double click downloads once', async () => {
    const downloads: string[] = []
    host.on('download', file => downloads.push(file.suggestedFilename()))
    const downloading = host.waitForEvent('download')
    await downloadButton(host).click()
    await host.waitForTimeout(150)
    await downloadButton(host).click()
    const path = await (await downloading).path()
    expect((await stat(path)).size).toBeGreaterThan(0)
    await host.waitForTimeout(750)
    // Playwright's WebKit reports the spaces as underscores, and on macOS the
    // accented letters in two parts.
    expect(
      downloads.map(name => name.replace(/_/g, ' ').normalize('NFC')),
    ).toEqual([`${roomName}.xlsx`])
    expect(await readAnalyticsEvents(host, 'spreadsheet_downloaded')).toEqual([
      {
        eventName: 'spreadsheet_downloaded',
        eventParams: { schema_version: 'v1', ui_language: 'es' },
      },
    ])
  })

  await test.step('Guests see the players without the download', async () => {
    await guest.goto(roomUrl)
    await expect(playerRows(guest)).toHaveCount(2)
    // The spreadsheet would appear shortly after the list.
    await guest.waitForTimeout(750)
    await expect(downloadButton(guest)).toHaveCount(0)
  })
})

test('a spreadsheet that cannot load stays hidden until the connection returns', async ({
  page,
}) => {
  let failing = true
  let failures = 0
  const inspect = async (route: Route) => {
    const response = await route.fetch()
    if (failing && (await response.text()).includes('Zipclex')) {
      failures += 1
      await route.abort('failed')
      return
    }
    await route.fulfill({ response })
  }
  const inspections: Promise<void>[] = []
  await page.route('**/_next/static/chunks/**', route => {
    if (!failing) return route.fallback()
    const inspection = inspect(route)
    inspections.push(inspection)
    return inspection
  })

  await createRoom(page, roomName)
  await configureRoom(page)
  expect(failures).toBe(0)
  await page
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(playerRows(page)).toHaveCount(2)
  await expect.poll(() => failures).toBeGreaterThan(0)
  await expect(page.getByText('Links para cada persona')).toHaveCount(0)

  failing = false
  // The next screen downloads meanwhile. An inspection still running when the
  // test ends would fail it, or the next one.
  await Promise.all(inspections)
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(downloadButton(page)).toBeVisible()
})
