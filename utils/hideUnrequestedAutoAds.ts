interface TCData {
  eventStatus?: string
  gdprApplies?: boolean
  purpose?: { consents?: Record<number, boolean> }
}

type ConsentWindow = Window & {
  googlefc?: { callbackQueue?: Pick<object[], 'push'> }
  __tcfapi?: (
    command: 'addEventListener',
    version: 2,
    callback: (data: TCData, success: boolean) => void,
  ) => void
}

// Google holds its automatic units until visitors answer the consent message.
// After a rejection it leaves them unrequested, without a status, until the next
// page load. Mark only the units already on the page: units added later must
// stay visible, because Google may not request an ad for a hidden unit.
export const hideUnrequestedAutoAds = () => {
  const consentWindow = window as ConsentWindow
  const googlefc = (consentWindow.googlefc = consentWindow.googlefc || {})
  const queue = (googlefc.callbackQueue = googlefc.callbackQueue || [])
  queue.push({
    CONSENT_API_READY: () => {
      consentWindow.__tcfapi?.('addEventListener', 2, (data, success) => {
        if (
          !success ||
          !data.gdprApplies ||
          data.eventStatus !== 'useractioncomplete' ||
          // Purpose 1 is storage. Without it Google requests nothing here.
          data.purpose?.consents?.[1]
        ) {
          return
        }
        document
          .querySelectorAll('.google-auto-placed > ins.adsbygoogle')
          .forEach(unit => unit.setAttribute('data-ad-unrequested', 'true'))
      })
    },
  })
}
