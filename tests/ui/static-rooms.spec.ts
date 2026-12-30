import { test, expect } from './fixtures'
import { createReadyRoom, testPlayerNames } from './room-setup'

// Next.js asks for this address when a page needs the server to open.
test('goes from the home page to the cards without asking the server for page data', async ({
  page,
}) => {
  const dataRequests: string[] = []
  page.on('request', request => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/_next/data/')) dataRequests.push(pathname)
  })

  await createReadyRoom(page, 'Pantallas estáticas')
  await page
    .getByTestId('player-row')
    .filter({ hasText: testPlayerNames.player })
    .getByRole('button', { name: /^Jugar/ })
    .click()
  await expect(page.getByTestId('bingo-card')).toHaveCount(2)

  expect(dataRequests).toEqual([])
})
