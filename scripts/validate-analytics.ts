import assert from 'assert'
import { runInNewContext } from 'vm'
import { getAnalyticsInitializationScript } from '../utils/analyticsPageContext'
import {
  getAnalyticsPageType,
  getBackgroundSelectedEventParams,
  getBingoCageResultEventParams,
  getCelebrationUsedEventParams,
  getFeedbackSubmittedEventParams,
  getLanguageChangedEventParams,
  getPlayerCardOpenedEventParams,
  getPrintKitDownloadedEventParams,
  getRoomCreatedEventParams,
  getRoomRestartedEventParams,
  getPrizeClaimedEventParams,
  getRoomStartedEventParams,
  getSoundUsedEventParams,
  getSpreadsheetDownloadedEventParams,
  getTutorialEventParams,
  markFirstAnalyticsUseInPlay,
} from '../utils/analyticsEvents'
import { getBackgroundAnalyticsValue } from '../utils/backgroundAnalytics'
import { BACKGROUND_CELL_VALUES } from '../utils/backgroundCatalog'
import {
  logEvent,
  normalizeRoutePath,
  pageview,
  updateAnalyticsPageContext,
} from '../utils/gtag'

const origin = 'https://coronabingo.com.ar'
const createdAt = new Date('2026-09-27T12:00:00.000Z')
const roomCreatedParams = getRoomCreatedEventParams('es', createdAt)
const roomStartedParams = getRoomStartedEventParams({
  createdAt,
  hideNumbersMeaning: true,
  language: 'en',
  playNumber: 2,
  playerCount: 14,
  prizeClaims: true,
  replayPath: 'same_players',
  usesOnlineSpinner: false,
})
const roomRestartedParams = getRoomRestartedEventParams({
  createdAt,
  language: 'es',
  playNumber: 1,
  replayPath: 'room_setup',
})
const celebrationUsedParams = getCelebrationUsedEventParams({
  celebrationType: 'pallbearers',
  firstUseInPlay: 'yes',
  language: 'es',
  playNumber: 2,
})
const soundUsedParams = getSoundUsedEventParams({
  firstUseInPlay: 'no',
  language: 'en',
  playNumber: 2,
  soundCatalog: 'extra',
  soundKey: 'patao_coronabingo',
})
const presetBackground = getBackgroundAnalyticsValue({
  type: 'img',
  value: 'coronavirus.gif',
})
const customBackground = getBackgroundAnalyticsValue({
  type: 'url',
  value: 'https://private.example/image.png',
})
const backgroundSelectedParams = getBackgroundSelectedEventParams({
  ...customBackground,
  language: 'en',
})
const playerCardOpenedParams = getPlayerCardOpenedEventParams({
  ...presetBackground,
  language: 'es',
  playNumber: 2,
})

assert.deepStrictEqual(
  getBingoCageResultEventParams({
    language: 'es',
    result: 'animated',
    usesOnlineSpinner: true,
  }),
  {
    result: 'animated',
    schema_version: 'v1',
    spinner_mode: 'online',
    ui_language: 'es',
  },
)
assert.deepStrictEqual(
  getBingoCageResultEventParams({
    language: 'en',
    result: 'too_slow',
    usesOnlineSpinner: false,
  }),
  {
    reason: 'too_slow',
    result: 'fallback',
    schema_version: 'v1',
    spinner_mode: 'physical',
    ui_language: 'en',
  },
)

assert.deepStrictEqual(getFeedbackSubmittedEventParams('es', 'sent'), {
  result: 'sent',
  schema_version: 'v1',
  ui_language: 'es',
})

assert.deepStrictEqual(getPrintKitDownloadedEventParams('en', 54), {
  card_count: 54,
  schema_version: 'v1',
  ui_language: 'en',
})

assert.deepStrictEqual(getSpreadsheetDownloadedEventParams('es'), {
  schema_version: 'v1',
  ui_language: 'es',
})

assert.deepStrictEqual(roomCreatedParams, {
  room_created_date: '2026-09-27',
  schema_version: 'v1',
  ui_language: 'es',
})
assert.deepStrictEqual(roomStartedParams, {
  number_meanings: 'hidden',
  play_kind: 'replay',
  play_number: 2,
  player_count: 14,
  prize_claims: 'on',
  replay_path: 'same_players',
  room_created_date: '2026-09-27',
  schema_version: 'v1',
  spinner_mode: 'physical',
  ui_language: 'en',
})
assert.deepStrictEqual(
  getPrizeClaimedEventParams({
    claimedBy: 'host',
    language: 'es',
    playNumber: 2,
    prize: 'line',
    result: 'won',
  }),
  {
    claimed_by: 'host',
    play_number: 2,
    prize: 'line',
    result: 'won',
    schema_version: 'v1',
    ui_language: 'es',
  },
)
assert.deepStrictEqual(roomRestartedParams, {
  first_restart: 'yes',
  replay_path: 'room_setup',
  restart_number: 1,
  room_created_date: '2026-09-27',
  schema_version: 'v1',
  ui_language: 'es',
})
assert.deepStrictEqual(celebrationUsedParams, {
  celebration_type: 'pallbearers',
  first_use_in_play: 'yes',
  play_number: 2,
  schema_version: 'v1',
  ui_language: 'es',
})
assert.deepStrictEqual(soundUsedParams, {
  first_use_in_play: 'no',
  play_number: 2,
  schema_version: 'v1',
  sound_catalog: 'extra',
  sound_key: 'patao_coronabingo',
  ui_language: 'en',
})
assert.deepStrictEqual(backgroundSelectedParams, {
  background_key: 'custom_url',
  background_source: 'custom_url',
  schema_version: 'v1',
  ui_language: 'en',
})
assert.deepStrictEqual(playerCardOpenedParams, {
  background_key: 'covid_19',
  background_source: 'preset',
  play_number: 2,
  schema_version: 'v1',
  ui_language: 'es',
})
assert.strictEqual(
  new Set(BACKGROUND_CELL_VALUES.map(({ analyticsKey }) => analyticsKey)).size,
  BACKGROUND_CELL_VALUES.length,
  'Preset analytics identities must be unique',
)
for (const preset of BACKGROUND_CELL_VALUES) {
  assert.deepStrictEqual(getBackgroundAnalyticsValue(preset), {
    backgroundKey: preset.analyticsKey,
    backgroundSource: 'preset',
  })
}
assert.strictEqual(getAnalyticsPageType('/'), 'home')
assert.strictEqual(getAnalyticsPageType('/room/[roomId]'), 'room_lobby')
assert.strictEqual(
  getAnalyticsPageType('/room/[roomId]/[playerId]'),
  'player_card',
)
assert.strictEqual(getAnalyticsPageType('/room/[roomId]/admin'), 'room_setup')
assert.strictEqual(
  getAnalyticsPageType('/cartones-de-bingo-para-imprimir'),
  'printable_kit',
)
assert.strictEqual(getAnalyticsPageType('/about'), 'about')
assert.strictEqual(getAnalyticsPageType('/contact'), 'contact')
assert.strictEqual(getAnalyticsPageType('/privacy'), 'privacy')
assert.strictEqual(getAnalyticsPageType('/404'), 'not_found')
assert.deepStrictEqual(
  getLanguageChangedEventParams({
    fromLanguage: 'es',
    pathname: '/room/[roomId]/[playerId]',
    toLanguage: 'en',
  }),
  {
    from_language: 'es',
    page_type: 'player_card',
    schema_version: 'v1',
    to_language: 'en',
    ui_language: 'en',
  },
)
assert.deepStrictEqual(getTutorialEventParams('en'), {
  schema_version: 'v1',
  tutorial_language: 'en',
  tutorial_provider: 'self_hosted',
  tutorial_version: '2027-01-v5',
  ui_language: 'en',
})

const validateAnalyticsTypes = (log: typeof logEvent) => {
  // @ts-expect-error Room names are not part of the room_created contract.
  log('room_created', { ...roomCreatedParams, description: 'private name' })
  // @ts-expect-error Spinner values must use the closed analytics vocabulary.
  log('room_started', { ...roomStartedParams, spinner_mode: 'sometimes' })
  log('tutorial_opened', {
    ...getTutorialEventParams('es'),
    // @ts-expect-error Tutorial providers must use the closed analytics vocabulary.
    tutorial_provider: 'vimeo',
  })
  log('sound_used', {
    ...soundUsedParams,
    // @ts-expect-error Sound paths are not valid analytics keys.
    sound_key: '/sounds/private.mp3',
  })
  log('background_selected', {
    ...backgroundSelectedParams,
    // @ts-expect-error Raw URLs are not valid analytics background keys.
    background_key: 'https://private.example/image.png',
  })
}

void validateAnalyticsTypes

assert.strictEqual(normalizeRoutePath('/', 'es', 'es'), '/')
assert.strictEqual(normalizeRoutePath('/', 'en', 'es'), '/en')
assert.strictEqual(
  normalizeRoutePath('/cartones-de-bingo-para-imprimir', 'es', 'es'),
  '/cartones-de-bingo-para-imprimir',
)
assert.strictEqual(
  normalizeRoutePath('/cartones-de-bingo-para-imprimir', 'en', 'es'),
  '/en/printable-bingo-cards',
)
assert.strictEqual(
  normalizeRoutePath('/room/[roomId]?private=value#fragment', 'es', 'es'),
  '/room/[roomId]',
)

const calls: unknown[][] = []
const sessionStorageValues = new Map<string, string>()

process.env.GA_TRACKING_ID = 'G-TEST123'
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: {
    gtag: (...args: unknown[]) => {
      calls.push(args)
    },
    location: {
      origin,
      href: `${origin}/room/private-room/private-player?secret=value#private-fragment`,
      pathname: '/room/private-room/private-player',
    },
    sessionStorage: {
      getItem: (key: string) => sessionStorageValues.get(key) || null,
      setItem: (key: string, value: string) => {
        sessionStorageValues.set(key, value)
      },
    },
  },
})
Object.defineProperty(globalThis, 'document', {
  configurable: true,
  value: {
    referrer: `${origin}/room/private-room/private-player?secret=value`,
    title: 'Coronabingo | Tu juego de Bingo Online',
  },
})

assert.strictEqual(
  markFirstAnalyticsUseInPlay('celebration_used', 'private-room', 1),
  'yes',
)
assert.strictEqual(
  markFirstAnalyticsUseInPlay('celebration_used', 'private-room', 1),
  'no',
)
assert.strictEqual(
  markFirstAnalyticsUseInPlay('sound_used', 'private-room', 1),
  'yes',
)

pageview({
  defaultLocale: 'es',
  locale: 'es',
  pathname: '/room/[roomId]/[playerId]',
})
pageview({
  defaultLocale: 'es',
  locale: 'es',
  pathname: '/room/[roomId]/[playerId]',
})
pageview({
  defaultLocale: 'es',
  locale: 'en',
  pathname: '/room/[roomId]/[playerId]',
})
updateAnalyticsPageContext(
  '/room/private-room/private-player?secret=value#private-fragment',
)
logEvent('room_created', roomCreatedParams)

assert.strictEqual(calls.length, 6)
assert.deepStrictEqual(calls[1], [
  'event',
  'page_view',
  {
    send_to: 'G-TEST123',
    page_location: `${origin}/room/[roomId]/[playerId]`,
    page_title: 'Coronabingo | Tu juego de Bingo Online',
    page_referrer: `${origin}/room/[roomId]/[playerId]`,
  },
])
assert.deepStrictEqual(calls[3], [
  'event',
  'page_view',
  {
    send_to: 'G-TEST123',
    page_location: `${origin}/en/room/[roomId]/[playerId]`,
    page_title: 'Coronabingo | Tu juego de Bingo Online',
    page_referrer: `${origin}/room/[roomId]/[playerId]`,
  },
])
assert.deepStrictEqual(calls[5], [
  'event',
  'room_created',
  {
    ...roomCreatedParams,
    send_to: 'G-TEST123',
    page_location: `${origin}/room/[roomId]/[playerId]`,
    page_referrer: `${origin}/en/room/[roomId]/[playerId]`,
  },
])

// Configuration applies even when an automatic event supplies no page context.
assert.deepStrictEqual(
  calls.filter(([command]) => command === 'config'),
  [
    [
      'config',
      'G-TEST123',
      {
        page_location: `${origin}/room/[roomId]/[playerId]`,
        page_referrer: `${origin}/room/[roomId]/[playerId]`,
        send_page_view: false,
        update: true,
      },
    ],
    [
      'config',
      'G-TEST123',
      {
        page_location: `${origin}/en/room/[roomId]/[playerId]`,
        page_referrer: `${origin}/room/[roomId]/[playerId]`,
        send_page_view: false,
        update: true,
      },
    ],
    [
      'config',
      'G-TEST123',
      {
        page_location: `${origin}/room/[roomId]/[playerId]`,
        page_referrer: `${origin}/en/room/[roomId]/[playerId]`,
        send_page_view: false,
        update: true,
      },
    ],
  ],
)

for (const [path, expectedPath] of [
  ['/room/private-room', '/room/[roomId]'],
  ['/room/private-room/admin', '/room/[roomId]/admin'],
  ['/en/room/private-room/private-player', '/en/room/[roomId]/[playerId]'],
  ['/es/room/private-room/private-player/', '/es/room/[roomId]/[playerId]'],
  [
    '/room/private-room/private-player/extra-private',
    '/room/[roomId]/[playerId]',
  ],
  ['/en', '/en'],
  ['/', '/'],
]) {
  for (const [referrer, expectedReferrer] of [
    [
      'android-app://com.google.android.gm/private',
      'android-app://com.google.android.gm/',
    ],
    ['', ''],
    ['invalid URL', ''],
    [
      'https://external.example/private?secret=value#private-fragment',
      'https://external.example/',
    ],
    [
      `${origin}/room/private-room/admin?secret=value#private-fragment`,
      `${origin}/room/[roomId]/admin`,
    ],
  ]) {
    const sandbox = {
      window: {
        location: { href: `${origin}${path}?secret=value#private-fragment` },
      },
      document: { referrer },
      URL,
    }
    // Match the browser global and execute the exact inline bootstrap, without
    // gtag.js or React. Privacy must be configured before either can run.
    Object.assign(sandbox, sandbox.window)
    Object.assign(sandbox, { window: sandbox })
    const commands = runInNewContext(
      `${getAnalyticsInitializationScript(
        'G-TEST123',
      )}; dataLayer.map(c => Array.from(c))`,
      sandbox,
    )
    const [consent, , config] = JSON.parse(JSON.stringify(commands))
    // Consent defaults only work when queued before any measurement command.
    assert.deepStrictEqual(consent.slice(0, 2), ['consent', 'default'])
    const { region, wait_for_update: wait, ...states } = consent[2]
    assert.deepStrictEqual(states, {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
    })
    assert.strictEqual(new Set(region).size, 32)
    assert.ok(['ES', 'GB', 'CH'].every(code => region.includes(code)))
    assert.ok(!region.includes('AR'))
    assert.ok(wait >= 60_000 && wait < 2_147_483_647)
    assert.deepStrictEqual(config, [
      'config',
      'G-TEST123',
      {
        send_page_view: false,
        page_location: `${origin}${expectedPath}`,
        page_referrer: expectedReferrer,
      },
    ])
    assert.strictEqual(commands.length, 3)
    assert.ok(!JSON.stringify(commands).includes('private-'))
    assert.ok(!JSON.stringify(commands).includes('secret=value'))
  }
}

Object.defineProperty(window, 'gtag', {
  configurable: true,
  value: () => {
    throw new Error('Tag unavailable')
  },
})
assert.doesNotThrow(() =>
  updateAnalyticsPageContext('/room/other-private/admin'),
)
assert.doesNotThrow(() => updateAnalyticsPageContext('http://['))
delete process.env.GA_TRACKING_ID
assert.doesNotThrow(() => updateAnalyticsPageContext('/en'))
assert.strictEqual(calls.length, 6)

console.log(
  'Analytics routes, stream context, and event destination are valid.',
)
