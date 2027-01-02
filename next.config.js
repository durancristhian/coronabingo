const { join } = require('path')

const { locales, defaultLocale, localeDetection } = require('./i18n.json')
const printKits = require('./utils/printKits.json')

const uiTests = process.env.UI_TESTS === '1'
let uiTestId
if (uiTests) {
  const { appEnv } = require('./tests/ui/environment')
  uiTestId = JSON.parse(appEnv.UI_TEST_CONFIG).id
  for (const [name, value] of Object.entries(appEnv)) {
    if (process.env[name] !== value) {
      throw new Error(
        `Invalid UI test configuration: ${name}. Use npm run ui-tests.`,
      )
    }
  }
} else if (process.env.FIRESTORE_EMULATOR_HOST || process.env.UI_TESTS) {
  throw new Error(
    'Emulator configuration requires the isolated UI test runner.',
  )
}
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: Boolean(process.env.ANALYZE_BUNDLE),
  openAnalyzer: false,
})

const immutable = {
  key: 'Cache-Control',
  value: 'public, max-age=31536000, immutable',
}

const nextConfig = {
  ...(uiTests && {
    distDir: '.next-ui-tests',
    typescript: { tsconfigPath: 'tsconfig.ui-tests.json' },
  }),
  i18n: { locales, defaultLocale, localeDetection },
  // By default Next adds its own instructions for agents to AGENTS.md, and
  // fails an agent's first build when the installed version has an advisory.
  experimental: { agentUpgrade: false },
  images: { disableStaticImages: true },
  productionBrowserSourceMaps: true,
  headers: async () => [
    ...(uiTests
      ? [
          {
            source: '/:path*',
            headers: [{ key: 'x-coronabingo-ui-run', value: uiTestId }],
          },
        ]
      : []),
    // Browsers keep these for up to 7 days, so their URLs carry the
    // PICTURES_VERSION of utils/backgroundCell.ts.
    ...['/background-cells/:path*', '/cursor/:asset'].map(source => ({
      source,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
    })),
    {
      // Search engines should list the page of the kit, not each PDF.
      source: '/print-kits/:asset',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, immutable],
    },
    // Vercel sends the name of the file, which wins over the link's `download`.
    ...printKits[defaultLocale].map(({ cards }) => ({
      source: `/print-kits/:kit(kit-\\w+-${cards}\\..+)`,
      headers: [
        {
          key: 'Content-Disposition',
          value: `inline; filename="coronabingo-${cards}.pdf"`,
        },
      ],
    })),
    {
      source: '/tutorials/:asset',
      headers: [immutable],
    },
  ],
  // Only the printable kit has a different address in each language. Keep it in
  // sync with utils/localizedPaths.ts and the matcher in proxy.ts.
  redirects: async () => [
    {
      source: '/en/cartones-de-bingo-para-imprimir',
      destination: '/en/printable-bingo-cards',
      locale: false,
      permanent: true,
    },
    {
      // The default language: also matches the address without `/es`.
      source: '/es/printable-bingo-cards',
      destination: '/en/printable-bingo-cards',
      locale: false,
      permanent: true,
    },
  ],
  rewrites: async () => [
    {
      source: '/en/printable-bingo-cards',
      destination: '/en/cartones-de-bingo-para-imprimir',
      locale: false,
    },
  ],
  env: {
    UI_TESTS: uiTests ? '1' : '',
    FIRESTORE_EMULATOR_HOST: uiTests ? process.env.FIRESTORE_EMULATOR_HOST : '',
    /* FIREBASE */
    API_KEY: process.env.API_KEY,
    PROJECT_ID: process.env.PROJECT_ID,
    APP_ID: process.env.APP_ID,
    /* Google Analytics */
    GA_TRACKING_ID: process.env.GA_TRACKING_ID,
    /* Sentry */
    SENTRY_DSN: process.env.SENTRY_DSN,
    /* Other */
    URL: process.env.URL,
  },
  webpack: (config, { isServer }) => {
    // Next does not track these files: without this, a cached build would keep
    // the CSS made with their earlier version. The lockfile covers the plugins.
    config.cache.buildDependencies.postcss = [
      join(__dirname, 'package-lock.json'),
      join(__dirname, 'postcss.config.js'),
      join(__dirname, 'scripts/postcss-content-dependencies.js'),
    ]

    // Firestore ships a regular-expression engine and a Buffer polyfill that
    // only pipeline queries and the server need. Players never download them.
    if (!isServer) {
      const unused = join(__dirname, 'utils/firestoreUnusedModules.js')
      config.module.rules.push({
        test: /[\\/]@firebase[\\/]firestore[\\/]dist[\\/]/,
        resolve: { alias: { re2js$: unused, buffer$: unused } },
      })
    }

    // Imported files are published as separate content-hashed URLs, which
    // Next serves as immutable; inlining them would grow the JavaScript.
    config.module.rules.push({
      test: /\.(jpg|jpeg|png|svg|gif|ico|webp|jp2|avif)$/,
      issuer: /\.[jt]sx?$/,
      type: 'asset/resource',
      generator: { filename: 'static/media/[name].[hash:8][ext]' },
    })

    return config
  },
}

module.exports = withBundleAnalyzer(nextConfig)
