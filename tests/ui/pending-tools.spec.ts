import { readAnalyticsEvents } from './analytics'
import { withDeniedWrites } from './denied-writes'
import { test, expect } from './fixtures'
import { createReadyRoom, openCards, testPlayerNames } from './room-setup'

for (const locale of ['es', 'en']) {
  const playButton = locale === 'en' ? 'Play' : 'Jugar'

  test(`${locale}: confetti blocks pending writes and retries rejected writes`, async ({
    page,
    request,
  }) => {
    await createReadyRoom(page, `Pending tools ${locale}`)
    const lobbyPath = new URL(page.url()).pathname
    if (locale === 'en') {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`/en${lobbyPath}`)
    }
    await openCards(page, testPlayerNames.host, playButton)

    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))

    const button = page.locator('#toggle-confetti')
    const events = () => readAnalyticsEvents(page, 'celebration_used')
    await withDeniedWrites(page, request, 'room', async () => {
      await button.click()
      await expect.poll(() => errors.length).toBe(1)
      expect(errors[0]).toMatch(/permission|insufficient/i)
      await expect(button).toBeEnabled()
      expect(await events()).toEqual([])
    })

    try {
      await page.context().setOffline(true)
      await button.evaluate(element => {
        const button = element as HTMLButtonElement
        button.click()
        button.click()
      })
      await expect(button).toBeDisabled()
      expect(await events()).toEqual([])
    } finally {
      await page.context().setOffline(false)
    }
    await expect.poll(events).toHaveLength(1)
    await expect(button).toBeEnabled()
    await expect(button).toHaveAccessibleName(
      locale === 'en' ? 'Hide confetti' : 'Ocultar confeti',
    )
    // Hiding is a second successful write and must not log another use.
    await button.click()
    await expect(button).toHaveAccessibleName(
      locale === 'en' ? 'Show confetti' : 'Mostrar confeti',
    )
    expect(await events()).toHaveLength(1)
  })
}

for (const locale of ['es', 'en']) {
  const playButton = locale === 'en' ? 'Play' : 'Jugar'

  test(`${locale}: a denied restart stays in the dialog and retries`, async ({
    page,
    playerPage,
    request,
  }) => {
    await page.setViewportSize({
      width: locale === 'es' ? 1280 : 320,
      height: locale === 'es' ? 800 : 568,
    })
    await createReadyRoom(page, `Restart retry ${locale}`)
    const lobbyPath = new URL(page.url()).pathname
    await playerPage.goto(`${locale === 'en' ? '/en' : ''}${lobbyPath}`)
    await openCards(playerPage, testPlayerNames.player, playButton)
    if (locale === 'en') await page.goto(`/en${lobbyPath}`)
    await openCards(page, testPlayerNames.host, playButton)
    const hostPath = new URL(page.url()).pathname
    await page.locator('#reboot-game:visible').click()
    const dialog = page.getByRole('dialog')
    const button = dialog.getByRole('button', {
      name:
        locale === 'en'
          ? 'Change players or options'
          : 'Cambiar personas u opciones',
    })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const restarts = () => readAnalyticsEvents(page, 'room_restarted')
    await withDeniedWrites(page, request, 'room', async () => {
      await button.click()
      await expect(dialog.getByRole('alert')).toHaveText(
        locale === 'en'
          ? "We couldn't restart the game. Try again."
          : 'No pudimos reiniciar la partida. Inténtalo de nuevo.',
      )
      await expect(button).toBeEnabled()
      await expect(button).toBeFocused()
      expect(new URL(page.url()).pathname).toBe(hostPath)
      await expect(playerPage.getByTestId('bingo-card')).toHaveCount(2)
      expect(await restarts()).toEqual([])
      expect(errors).toEqual([])
    })
    try {
      await page.context().setOffline(true)
      await button.evaluate(element => {
        const confirm = element as HTMLButtonElement
        confirm.click()
        confirm.click()
      })
      await expect(button).toBeDisabled()
      await expect(dialog.getByRole('alert')).toHaveCount(0)
    } finally {
      await page.context().setOffline(false)
    }
    await expect(
      page.getByRole('heading', {
        name: locale === 'en' ? 'Set up room' : 'Preparar sala',
        exact: true,
      }),
    ).toBeVisible()
    await expect(playerPage.getByTestId('bingo-card')).toHaveCount(0)
    await expect.poll(restarts).toHaveLength(1)
    expect(errors).toEqual([])
  })
}
