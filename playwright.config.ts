import { existsSync } from 'node:fs'
import { defineConfig, devices, webkit } from '@playwright/test'
import { baseURL } from './tests/ui/environment'

if (process.env.UI_TEST_RUNNER !== '1') {
  throw new Error('Use npm run ui-tests to prepare and isolate the services.')
}

// On recent Ubuntu this check rejects WebKit although it bundles the libraries.
// A library that is really missing still fails at launch, with its name.
process.env.PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = '1'

// Phones run only the journeys tagged @mobile, to keep the suite short.
const phone = (name: string, device: string) => ({
  name,
  grep: /@mobile/,
  use: { ...devices[device] },
})
const runIphone = Boolean(process.env.CI) || existsSync(webkit.executablePath())

export default defineConfig({
  testDir: './tests/ui',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  // Files run at once in CI, which has 4 cores, against the same emulator:
  // a test must only change its own rooms.
  workers: process.env.CI ? 2 : 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 90_000,
  expect: { timeout: 15_000 },
  outputDir: 'test-results',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    locale: 'es-AR',
    actionTimeout: 15_000,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', testIgnore: '**/mobile-room.spec.ts' },
    phone('android', 'Pixel 7'),
    ...(runIphone ? [phone('iphone', 'iPhone 15')] : []),
  ],
})
