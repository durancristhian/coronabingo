import {
  AnalyticsCageFailure,
  AnalyticsClaimResult,
  AnalyticsEventMap,
  AnalyticsFirstUse,
  AnalyticsLanguage,
  AnalyticsPageType,
  AnalyticsReplayPath,
  AnalyticsSoundCatalog,
  AnalyticsSoundKey,
} from '~/interfaces/analytics/Events'
import { BackgroundAnalyticsValue } from './backgroundAnalytics'
import { printableKitPath } from './localizedPaths'
import { readRecent, writeRecent } from './recentStorage'

const getAnalyticsLanguage = (language: string): AnalyticsLanguage =>
  language === 'en' ? 'en' : 'es'

const getEventContext = (language: string) => ({
  schema_version: 'v1' as const,
  ui_language: getAnalyticsLanguage(language),
})

const getRoomCreatedDate = (createdAt: Date) =>
  createdAt.toISOString().slice(0, 10)

export const getRoomCreatedEventParams = (
  language: string,
  createdAt: Date,
): AnalyticsEventMap['room_created'] => ({
  ...getEventContext(language),
  room_created_date: getRoomCreatedDate(createdAt),
})

interface RoomStartedEventOptions {
  createdAt: Date
  hideNumbersMeaning: boolean
  language: string
  playNumber: number
  playerCount: number
  prizeClaims: boolean
  replayPath: AnalyticsReplayPath
  usesOnlineSpinner: boolean
}

export const getRoomStartedEventParams = ({
  createdAt,
  hideNumbersMeaning,
  language,
  playNumber,
  playerCount,
  prizeClaims,
  replayPath,
  usesOnlineSpinner,
}: RoomStartedEventOptions): AnalyticsEventMap['room_started'] => ({
  ...getEventContext(language),
  number_meanings: hideNumbersMeaning ? 'hidden' : 'shown',
  play_kind: playNumber === 1 ? 'first_play' : 'replay',
  play_number: playNumber,
  player_count: playerCount,
  prize_claims: prizeClaims ? 'on' : 'off',
  ...(playNumber > 1 && { replay_path: replayPath }),
  room_created_date: getRoomCreatedDate(createdAt),
  spinner_mode: usesOnlineSpinner ? 'online' : 'physical',
})

interface RoomRestartedEventOptions {
  createdAt: Date
  language: string
  playNumber: number
  replayPath: AnalyticsReplayPath
}

export const getRoomRestartedEventParams = ({
  createdAt,
  language,
  playNumber,
  replayPath,
}: RoomRestartedEventOptions): AnalyticsEventMap['room_restarted'] => ({
  ...getEventContext(language),
  first_restart: playNumber === 1 ? 'yes' : 'no',
  replay_path: replayPath,
  restart_number: playNumber,
  room_created_date: getRoomCreatedDate(createdAt),
})

interface PrizeClaimedEventOptions {
  claimedBy: AnalyticsEventMap['prize_claimed']['claimed_by']
  language: string
  playNumber: number
  prize: AnalyticsEventMap['prize_claimed']['prize']
  result: AnalyticsClaimResult
}

export const getPrizeClaimedEventParams = ({
  claimedBy,
  language,
  playNumber,
  prize,
  result,
}: PrizeClaimedEventOptions): AnalyticsEventMap['prize_claimed'] => ({
  ...getEventContext(language),
  claimed_by: claimedBy,
  play_number: playNumber,
  prize,
  result,
})

interface BingoCageResultEventOptions {
  language: string
  result: 'animated' | 'reduced_motion' | AnalyticsCageFailure
  usesOnlineSpinner: boolean
}

export const getBingoCageResultEventParams = ({
  language,
  result,
  usesOnlineSpinner,
}: BingoCageResultEventOptions): AnalyticsEventMap['bingo_cage_result'] => ({
  ...getEventContext(language),
  spinner_mode: usesOnlineSpinner ? 'online' : 'physical',
  ...(result === 'animated' || result === 'reduced_motion'
    ? { result }
    : { reason: result, result: 'fallback' }),
})

// Never include the comment: it is free text and may hold personal data.
export const getFeedbackSubmittedEventParams = (
  language: string,
  result: AnalyticsEventMap['feedback_submitted']['result'],
): AnalyticsEventMap['feedback_submitted'] => ({
  ...getEventContext(language),
  result,
})

export const getNoLocalStorageEventParams = (
  language: string,
): AnalyticsEventMap['no_local_storage_support'] => getEventContext(language)

const pageTypesByPathname: Record<string, AnalyticsPageType> = {
  '/': 'home',
  '/about': 'about',
  '/contact': 'contact',
  '/privacy': 'privacy',
  [printableKitPath]: 'printable_kit',
  '/room/[roomId]': 'room_lobby',
  '/room/[roomId]/[playerId]': 'player_card',
  '/room/[roomId]/admin': 'room_setup',
}

export const getAnalyticsPageType = (pathname: string): AnalyticsPageType =>
  pageTypesByPathname[pathname] || 'not_found'

interface LanguageChangedEventOptions {
  fromLanguage: string
  pathname: string
  toLanguage: string
}

export const getLanguageChangedEventParams = ({
  fromLanguage,
  pathname,
  toLanguage,
}: LanguageChangedEventOptions): AnalyticsEventMap['language_changed'] => ({
  ...getEventContext(toLanguage),
  from_language: getAnalyticsLanguage(fromLanguage),
  page_type: getAnalyticsPageType(pathname),
  to_language: getAnalyticsLanguage(toLanguage),
})

export const getTutorialEventParams = (
  language: string,
): AnalyticsEventMap['tutorial_opened'] => {
  const tutorialLanguage = getAnalyticsLanguage(language)

  return {
    ...getEventContext(tutorialLanguage),
    tutorial_language: tutorialLanguage,
    tutorial_provider: 'self_hosted',
    tutorial_version: '2027-01-v5',
  }
}

interface BackgroundEventOptions extends BackgroundAnalyticsValue {
  language: string
}

export const getBackgroundSelectedEventParams = ({
  backgroundKey,
  backgroundSource,
  language,
}: BackgroundEventOptions): AnalyticsEventMap['background_selected'] => ({
  ...getEventContext(language),
  background_key: backgroundKey,
  background_source: backgroundSource,
})

interface PlayerCardOpenedEventOptions extends BackgroundEventOptions {
  playNumber: number
}

export const getPlayerCardOpenedEventParams = ({
  playNumber,
  ...background
}: PlayerCardOpenedEventOptions): AnalyticsEventMap['player_card_opened'] => ({
  ...getBackgroundSelectedEventParams(background),
  play_number: playNumber,
})

const playerCardOpenedFallback = new Set<string>()
const playerCardOpenedStorageKey = 'coronabingo:analytics:player-cards-opened'
const playerCardOpenedLimit = 200
// Earlier versions stored one key per game and never removed them.
const playerCardOpenedLegacyPrefix =
  'coronabingo:analytics:player-card-opened:v1:'

export const markPlayerCardOpened = (
  roomId: string,
  playerId: string,
  playNumber: number,
) => {
  const key = `${roomId}:${playerId}:${playNumber}`

  try {
    const legacyKeys = Object.keys(window.localStorage).filter(item =>
      item.startsWith(playerCardOpenedLegacyPrefix),
    )
    const opened = [
      ...readRecent(playerCardOpenedStorageKey),
      ...legacyKeys.map(item =>
        item.slice(playerCardOpenedLegacyPrefix.length),
      ),
    ]
    const isNew = !opened.includes(key)
    if (!isNew && !legacyKeys.length) return false

    writeRecent(
      playerCardOpenedStorageKey,
      [key, ...opened],
      playerCardOpenedLimit,
    )
    legacyKeys.forEach(item => window.localStorage.removeItem(item))
    return isNew
  } catch {
    // Fall back to in-memory deduplication when storage is unavailable.
  }

  if (playerCardOpenedFallback.has(key)) return false

  playerCardOpenedFallback.add(key)
  return true
}

type FirstUseEventName = 'celebration_used' | 'sound_used'

const firstUseFallback = new Set<string>()
const firstUseStoragePrefix = 'coronabingo:analytics:first-use:v1'

export const markFirstAnalyticsUseInPlay = (
  eventName: FirstUseEventName,
  roomId: string,
  playNumber: number,
): AnalyticsFirstUse => {
  const key = `${firstUseStoragePrefix}:${eventName}:${roomId}:${playNumber}`

  try {
    if (window.sessionStorage.getItem(key)) return 'no'

    window.sessionStorage.setItem(key, '1')
    return 'yes'
  } catch {
    // Fall back to in-memory deduplication when storage is unavailable.
  }

  if (firstUseFallback.has(key)) return 'no'

  firstUseFallback.add(key)
  return 'yes'
}

interface CelebrationUsedEventOptions {
  celebrationType: 'balloons' | 'confetti' | 'pallbearers'
  firstUseInPlay: AnalyticsFirstUse
  language: string
  playNumber: number
}

export const getCelebrationUsedEventParams = ({
  celebrationType,
  firstUseInPlay,
  language,
  playNumber,
}: CelebrationUsedEventOptions): AnalyticsEventMap['celebration_used'] => ({
  ...getEventContext(language),
  celebration_type: celebrationType,
  first_use_in_play: firstUseInPlay,
  play_number: playNumber,
})

interface SoundUsedEventOptions {
  firstUseInPlay: AnalyticsFirstUse
  language: string
  playNumber: number
  soundCatalog: AnalyticsSoundCatalog
  soundKey: AnalyticsSoundKey
}

export const getSoundUsedEventParams = ({
  firstUseInPlay,
  language,
  playNumber,
  soundCatalog,
  soundKey,
}: SoundUsedEventOptions): AnalyticsEventMap['sound_used'] => ({
  ...getEventContext(language),
  first_use_in_play: firstUseInPlay,
  play_number: playNumber,
  sound_catalog: soundCatalog,
  sound_key: soundKey,
})

export const getSpreadsheetDownloadedEventParams = (
  language: string,
): AnalyticsEventMap['spreadsheet_downloaded'] => getEventContext(language)

export const getPrintKitDownloadedEventParams = (
  language: string,
  cardCount: number,
): AnalyticsEventMap['print_kit_downloaded'] => ({
  ...getEventContext(language),
  card_count: cardCount,
})
