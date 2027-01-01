import { test, expect } from './fixtures'
import { createReadyRoom, openCards, testPlayerNames } from './room-setup'

test('number board keeps ten numbers per row across responsive widths', async ({
  page,
}) => {
  await createReadyRoom(page, 'QA bolillero responsive')
  await page
    .getByTestId('player-row')
    .filter({ hasText: testPlayerNames.host })
    .getByRole('button', { name: /^Jugar/ })
    .click()
  const board = page.locator('#ticket-numbers:visible')
  await expect(board.getByRole('button')).toHaveCount(90)

  await page.setViewportSize({ width: 390, height: 844 })
  const lastNumber = board.getByRole('button', { name: '90', exact: true })
  await lastNumber.click()
  await expect(page.getByTestId('called-number')).toHaveText(['90'])

  for (const locale of ['es', 'en']) {
    if (locale === 'en') {
      await page
        .getByRole('combobox', { name: 'Idioma', exact: true })
        .selectOption('en')
      await expect(page).toHaveURL(/\/en\/room\//)
      await expect(lastNumber).toHaveClass(/cb-number-board-cell--called/)
    }
    for (const width of [
      390,
      320,
      360,
      375,
      639,
      640,
      767,
      768,
      1023,
      1024,
      1280,
    ]) {
      await page.setViewportSize({ width, height: 844 })
      const geometry = await board.evaluate(element => {
        const bounds = element.getBoundingClientRect()
        const buttons = Array.from(element.querySelectorAll('button'))
        const cells = buttons.map(button => button.getBoundingClientRect())
        const rows = new Map<number, number>()
        cells.forEach(cell => rows.set(cell.top, (rows.get(cell.top) || 0) + 1))
        return {
          rows: Array.from(rows.values()),
          minCellWidth: Math.min(...cells.map(cell => cell.width)),
          withinBoard: cells.every(
            cell => cell.left >= bounds.left && cell.right <= bounds.right + 1,
          ),
          labelsWithinCells: buttons.every((button, index) => {
            const label = button.querySelector('span')!.getBoundingClientRect()
            return (
              label.left >= cells[index].left &&
              label.right <= cells[index].right + 1
            )
          }),
          noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
        }
      })
      const at = `${locale} at ${width}px`
      expect(geometry.rows, at).toEqual(Array(9).fill(10))
      expect(geometry.minCellWidth, at).toBeGreaterThanOrEqual(24)
      expect(geometry.withinBoard, at).toBe(true)
      expect(geometry.labelsWithinCells, at).toBe(true)
      expect(geometry.noOverflow, at).toBe(true)
    }
  }
  await lastNumber.click()
  await page.getByRole('button', { name: 'Remove 90' }).click()
  await expect(page.getByTestId('called-number')).toHaveCount(0)
})

for (const locale of ['es', 'en']) {
  test(`${locale} responsive controls keep identity and dialog focus`, async ({
    page: host,
    playerPage: player,
  }) => {
    await createReadyRoom(host, 'Responsive controls', {
      useOnlineCaller: true,
    })
    await player.goto(host.url())
    await openCards(player, testPlayerNames.player)
    await openCards(host, testPlayerNames.host)
    if (locale === 'en') {
      for (const page of [host, player]) {
        await page
          .getByRole('combobox', { name: 'Idioma', exact: true })
          .selectOption('en')
        await expect(page).toHaveURL(/\/en\/room\//)
      }
    }
    for (const width of [320, 768, 1023, 1024, 1280]) {
      await host.setViewportSize({ width, height: 800 })
      await expect(host.locator('#ticket-numbers:visible')).toBeVisible()
    }
    // The same opener and dialog must survive both directions across lg.
    for (const [from, to] of [
      [390, 1280],
      [1280, 390],
    ]) {
      await host.setViewportSize({ width: from, height: 844 })
      const trigger = host.locator('#configure-empty-cells')
      await trigger.focus()
      await host.keyboard.press('Enter')
      const dialog = host.getByRole('dialog')
      await expect(dialog).toBeVisible()
      const field = dialog.locator('#background')
      await field.fill('/background-cells/kun-aguero.jpg')
      await host.setViewportSize({ width: to, height: 844 })
      await expect(dialog).toBeVisible()
      await expect(field).toHaveValue('/background-cells/kun-aguero.jpg')
      await host.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(trigger).toBeFocused()
    }
    await host.locator('#next-number').click()
    await expect(host.getByTestId('called-number')).toHaveCount(1)
    await expect(player.getByTestId('called-number')).toHaveCount(1)
  })
}
