export type AnalyticsLanguage = 'en' | 'es'
export type AnalyticsFirstUse = 'no' | 'yes'
export type AnalyticsBackgroundKey =
  | 'blue'
  | 'christmas'
  | 'clippy'
  | 'covid_19'
  | 'football'
  | 'fruits'
  | 'ghana_pallbearers'
  | 'green'
  | 'hearts'
  | 'multicolor'
  | 'party'
  | 'pets'
  | 'pikachu'
  | 'pokemon'
  | 'yellow'
export type AnalyticsPageType =
  | 'about'
  | 'contact'
  | 'home'
  | 'not_found'
  | 'player_card'
  | 'printable_kit'
  | 'privacy'
  | 'room_lobby'
  | 'room_setup'
export type AnalyticsCageFailure =
  | 'draw_error'
  | 'no_canvas'
  | 'stalled'
  | 'too_slow'
export type AnalyticsShareMethod = 'copy' | 'telegram' | 'whatsapp'
/** The link in the footer, or the one that thanks for a downloaded kit. */
export type AnalyticsDonationPlace = 'footer' | 'kit_download'
export type AnalyticsClaimResult = 'error' | 'late' | 'not_yet' | 'won'
/** How a room got from one game to the next. */
export type AnalyticsReplayPath = 'room_setup' | 'same_players'

interface AnalyticsEventContext {
  schema_version: 'v1'
  ui_language: AnalyticsLanguage
}

interface TutorialEventParams extends AnalyticsEventContext {
  tutorial_language: AnalyticsLanguage
  tutorial_provider: 'self_hosted'
  tutorial_version: '2027-01-v5'
}

export interface AnalyticsEventMap {
  background_selected: AnalyticsEventContext & {
    background_key: AnalyticsBackgroundKey
  }
  bingo_cage_result: AnalyticsEventContext & {
    spinner_mode: 'online' | 'physical'
  } & (
      | { result: 'animated' | 'reduced_motion' }
      | { reason: AnalyticsCageFailure; result: 'fallback' }
    )
  celebration_used: AnalyticsEventContext & {
    celebration_type: 'confetti'
    first_use_in_play: AnalyticsFirstUse
    play_number: number
  }
  donation_opened: AnalyticsEventContext & {
    donation_place: AnalyticsDonationPlace
  }
  feedback_submitted: AnalyticsEventContext & {
    result: 'failed' | 'sent'
  }
  language_changed: AnalyticsEventContext & {
    from_language: AnalyticsLanguage
    page_type: AnalyticsPageType
    to_language: AnalyticsLanguage
  }
  no_local_storage_support: AnalyticsEventContext
  player_card_opened: AnalyticsEventContext & {
    background_key: AnalyticsBackgroundKey
    play_number: number
  }
  print_kit_downloaded: AnalyticsEventContext & {
    card_count: number
  }
  prize_claimed: AnalyticsEventContext & {
    /** The host can announce it for someone who did not use the button. */
    claimed_by: 'host' | 'player'
    play_number: number
    prize: 'bingo' | 'line'
    result: AnalyticsClaimResult
  }
  /** The code that protects the host's cards. */
  room_code_submitted: AnalyticsEventContext & {
    result: 'correct' | 'wrong'
  }
  room_created: AnalyticsEventContext & {
    room_created_date: string
  }
  room_restarted: AnalyticsEventContext & {
    first_restart: 'no' | 'yes'
    replay_path: AnalyticsReplayPath
    restart_number: number
    room_created_date: string
  }
  room_shared: AnalyticsEventContext & {
    page_type: AnalyticsPageType
    share_method: AnalyticsShareMethod
  }
  room_started: AnalyticsEventContext & {
    number_meanings: 'hidden' | 'shown'
    play_kind: 'first_play' | 'replay'
    play_number: number
    player_count: number
    prize_claims: 'off' | 'on'
    /** Only in a replay. */
    replay_path?: AnalyticsReplayPath
    room_created_date: string
    spinner_mode: 'online' | 'physical'
  }
  spreadsheet_downloaded: AnalyticsEventContext
  tutorial_begin: TutorialEventParams
  tutorial_complete: TutorialEventParams
  tutorial_engaged: TutorialEventParams & { watched_percent: 80 }
  tutorial_error: TutorialEventParams
  tutorial_opened: TutorialEventParams
}

export type AnalyticsEventName = keyof AnalyticsEventMap

export type CapturedAnalyticsEvent = {
  [EventName in AnalyticsEventName]: {
    eventName: EventName
    eventParams: AnalyticsEventMap[EventName]
  }
}[AnalyticsEventName]
