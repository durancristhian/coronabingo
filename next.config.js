/* eslint-disable @typescript-eslint/no-var-requires */

require('dotenv').config()

const { join } = require('path')

const tsconfig = require('./tsconfig.json')
const tsPaths = tsconfig.compilerOptions.paths
const { locales, defaultLocale, localeDetection } = require('./i18n.json')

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

const nextConfig = {
  ...(uiTests && {
    distDir: '.next-ui-tests',
    typescript: { tsconfigPath: 'tsconfig.ui-tests.json' },
  }),
  i18n: { locales, defaultLocale, localeDetection },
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
    // A file whose content changes needs a new name: browsers keep the old one
    // for up to 7 days.
    ...['/sounds/:path*', '/background-cells/:path*', '/cursor/:asset'].map(
      source => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      }),
    ),
    {
      // Content-versioned asset: publish changed bytes under a new filename.
      source: '/background-cells/coronavirus.28e4692f.webp',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=31536000, immutable',
        },
      ],
    },
    {
      // Search engines should list the page of the kit, not each PDF.
      source: '/print-kits/:asset',
      headers: [
        { key: 'X-Robots-Tag', value: 'noindex' },
        {
          key: 'Cache-Control',
          value: 'public, max-age=31536000, immutable',
        },
      ],
    },
    {
      source: '/tutorials/:asset',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=31536000, immutable',
        },
      ],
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
    DATABASE_URL: process.env.DATABASE_URL,
    PROJECT_ID: process.env.PROJECT_ID,
    MESSAGING_SENDER_ID: process.env.MESSAGING_SENDER_ID,
    APP_ID: process.env.APP_ID,
    /* Google Analytics */
    GA_TRACKING_ID: process.env.GA_TRACKING_ID,
    /* Sentry */
    SENTRY_DSN: process.env.SENTRY_DSN,
    /* Other */
    URL: process.env.URL,
  },
  webpack: (config, { isServer }) => {
    /*
      Convert tsconfig path
      { '@components/*': [ './src/components/*' ] }

      To webpack aliases
      { config.resolve.alias['@components'] = path.join(__dirname, './src/components') }
    */
    Object.keys(tsPaths).forEach(key => {
      const newKey = key.replace('/*', '')
      const value = tsPaths[key][0].replace('/*', '')

      config.resolve.alias[newKey] = join(__dirname, value)
    })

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
      test: /\.(jpg|jpeg|png|svg|gif|ico|webp|jp2|avif|mp3)$/,
      issuer: /\.[jt]sx?$/,
      type: 'asset/resource',
      generator: { filename: 'static/media/[name].[hash:8][ext]' },
    })

    return config
  },
}

module.exports = withBundleAnalyzer(nextConfig)
