import * as Sentry from '@sentry/browser'
import I18nProvider from 'next-translate/I18nProvider'
import App, { AppProps } from 'next/app'
import {
  Atkinson_Hyperlegible_Next,
  Bricolage_Grotesque,
} from 'next/font/google'
import Head from 'next/head'
import Router from 'next/router'
import React from 'react'
import Crash from '~/components/Crash'
import PageMetadata from '~/components/PageMetadata'
import Toasts from '~/components/Toasts'
import Providers from '~/contexts'
import { AdScriptProvider } from '~/contexts/AdScript'
import i18n from '~/i18n.json'
import '~/public/css/styles.css'
import { appTranslations } from '~/utils/appTranslations'
import { pageview, updateAnalyticsPageContext } from '~/utils/gtag'
import {
  minimizeSentryBreadcrumb,
  minimizeSentryEvent,
} from '~/utils/sentryPrivacy'

const defaultLanguage = i18n.defaultLocale

const headingFont = Bricolage_Grotesque({
  display: 'swap',
  subsets: ['latin'],
  weight: '700',
})

const bodyFont = Atkinson_Hyperlegible_Next({
  adjustFontFallback: false,
  display: 'swap',
  subsets: ['latin'],
  weight: 'variable',
})

if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    // Link scanners built on CefSharp (Outlook's, reportedly) reject promises with this; the app never does.
    ignoreErrors: ['Object Not Found Matching Id:'],
    beforeSend: minimizeSentryEvent,
    beforeBreadcrumb: minimizeSentryBreadcrumb,
  })
}

interface State {
  /** The address that broke. Any other one, such as the previous, still works. */
  crashedAt: string | null
}

export default class Coronabingo extends App<
  { err?: Error },
  AppProps['pageProps'],
  State
> {
  state: State = { crashedAt: null }

  // Without this, React leaves the page empty after an error.
  static getDerivedStateFromError(): State {
    return { crashedAt: Router.asPath }
  }

  private trackPageview = () => {
    // next/head updates in a passive effect; wait until after the first paint.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() =>
        pageview({
          defaultLocale: defaultLanguage,
          locale: Router.locale,
          pathname: Router.pathname,
        }),
      )
    })
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    Sentry.captureException(error, { extra: { ...errorInfo } })
  }

  componentDidMount() {
    const { err, router } = this.props
    // The code of the page failed to start. Next would load it again to complete
    // the address, and show its own error screen instead of `pages/_error`. That
    // second failure was the one Sentry heard about.
    if (err instanceof Error) {
      router.isSsr = false
      Sentry.captureException(err)
    }

    if (process.env.GA_TRACKING_ID) {
      updateAnalyticsPageContext()
      Router.events.on('beforeHistoryChange', updateAnalyticsPageContext)
      Router.events.on('routeChangeComplete', this.trackPageview)
      this.trackPageview()
    }
  }

  componentDidUpdate() {
    const { crashedAt } = this.state
    if (crashedAt !== null && crashedAt !== this.props.router.asPath)
      this.setState({ crashedAt: null })
  }

  componentWillUnmount() {
    Router.events.off('beforeHistoryChange', updateAnalyticsPageContext)
    Router.events.off('routeChangeComplete', this.trackPageview)
  }

  render() {
    const { Component, pageProps, router } = this.props
    const language = router.locale === 'en' ? 'en' : 'es'

    const head = (
      <Head>
        {/* As a child, React would escape the quotes of the font names. */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
          :root {
            --cb-font-heading: ${headingFont.style.fontFamily};
          }
          body.coronabingo-ui {
            font-family: ${bodyFont.style.fontFamily};
          }
        `,
          }}
        />
        <link rel="icon" href="/favicon.ico" />
        <meta
          name="viewport"
          content="width=device-width,initial-scale=1,maximum-scale=5"
        />
      </Head>
    )

    if (this.state.crashedAt === router.asPath)
      return (
        <React.Fragment>
          {head}
          <Crash />
        </React.Fragment>
      )

    return (
      <I18nProvider
        lang={language}
        namespaces={{ ...appTranslations[language], ...pageProps.namespaces }}
      >
        {head}
        <PageMetadata />
        <AdScriptProvider>
          <Providers>
            <Component {...pageProps} />
          </Providers>
        </AdScriptProvider>
        <Toasts />
      </I18nProvider>
    )
  }
}
