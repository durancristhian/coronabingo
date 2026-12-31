// This function is also serialized into the document bootstrap. Keep it
// self-contained so the inline script needs no bundled imports or closures.
export const getAnalyticsPageContext = (location: string, referrer: string) => {
  const currentUrl = new URL(location)
  const sanitize = (value: string) => {
    if (!value) return ''

    try {
      const url = new URL(value)
      if (url.origin !== currentUrl.origin) {
        // Android apps have no origin: android-app://package/
        return `${url.protocol}//${url.host}/`
      }

      const path = url.pathname.replace(/\/$/, '') || '/'
      const roomRoute = path.match(/^(\/(?:es|en))?\/room\/[^/]+(?:\/([^/]+))?/)
      if (!roomRoute) return `${url.origin}${path}`

      // Index directly: downlevel destructuring adds an out-of-scope helper
      // when this function is serialized by the scripts' ES5 compiler.
      const localePrefix = roomRoute[1] || ''
      const roomChild = roomRoute[2]
      const child = roomChild
        ? roomChild === 'admin'
          ? '/admin'
          : '/[playerId]'
        : ''
      return `${url.origin}${localePrefix}/room/[roomId]${child}`
    } catch {
      return ''
    }
  }

  return {
    page_location: sanitize(location),
    page_referrer: sanitize(referrer),
  }
}

// Visitors located in the EEA, the UK and Switzerland start without consent;
// Google's consent message updates these states with their answer. No default
// is set for other countries, which keep measuring without a prompt.
const consentRegions = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(
  ' ',
)
// The message loads after hydration and people take seconds to answer. Hold
// European hits until then. Keep this below 2147483647 (setTimeout limit).
const consentWaitMs = 600_000

export const getAnalyticsInitializationScript = (trackingId: string) => `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    region: ${JSON.stringify(consentRegions)},
    wait_for_update: ${consentWaitMs}
  });
  gtag('js', new Date());
  (function () {
    var context = (${getAnalyticsPageContext.toString()})(window.location.href, document.referrer);
    gtag('config', ${JSON.stringify(trackingId).replace(/</g, '\\u003c')}, {
      send_page_view: false,
      page_location: context.page_location,
      page_referrer: context.page_referrer
    });
  })();
`
