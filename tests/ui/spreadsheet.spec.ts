import { stat } from 'node:fs/promises'
import { Page } from '@playwright/test'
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
    // Playwright's WebKit reports the spaces as underscores.
    expect(downloads.map(name => name.replace(/_/g, ' '))).toEqual([
      `${roomName}.xlsx`,
    ])
    const events = await readAnalyticsEvents(host)
    expect(
      events.filter(event => event.eventName === 'spreadsheet_downloaded'),
    ).toEqual([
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
    await expect(guest.getByText('Links para cada persona')).toHaveCount(0)
  })
})

test('someone added without starting the game hides the spreadsheet', async ({
  page,
}) => {
  await createReadyRoom(page, roomName)
  await expect(downloadButton(page)).toBeVisible()
  await page.goBack()
  await page
    .getByRole('textbox', { name: 'Nombre *', exact: true })
    .fill('Carla')
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await page.goForward()
  await expect(playerRows(page)).toHaveCount(3)
  await expect(downloadButton(page)).toHaveCount(0)

  await page.goBack()
  await page
    .getByRole('button', { name: 'Empezar partida', exact: true })
    .click()
  await expect(playerRows(page)).toHaveCount(3)
  await expect(downloadButton(page)).toBeVisible()
})

test('a spreadsheet that cannot load stays hidden until the connection returns', async ({
  page,
}) => {
  let failing = true
  let failures = 0
  await page.route('**/_next/static/chunks/**', async route => {
    const response = await route.fetch()
    if (failing && (await response.text()).includes('Zipclex')) {
      failures += 1
      await route.abort('failed')
      return
    }
    await route.fulfill({ response })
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
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(downloadButton(page)).toBeVisible()
})
