import { Page } from '@playwright/test'
import { ANALYTICS_TEST_STORAGE_KEY } from '../../utils/gtag'

interface CapturedAnalyticsTestEvent {
  eventName: string
  eventParams: Record<string, number | string>
}

export async function readAnalyticsEvents(page: Page, eventName?: string) {
  const events = await page.evaluate(
    (storageKey): CapturedAnalyticsTestEvent[] =>
      JSON.parse(window.sessionStorage.getItem(storageKey) || '[]'),
    ANALYTICS_TEST_STORAGE_KEY,
  )
  return eventName
    ? events.filter(event => event.eventName === eventName)
    : events
}
