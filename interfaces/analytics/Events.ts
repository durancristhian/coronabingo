export type AnalyticsLanguage = 'en' | 'es'
export type AnalyticsFirstUse = 'no' | 'yes'
export type AnalyticsBackgroundKey =
  | 'blue'
  | 'clippy'
  | 'covid_19'
  | 'cremona'
  | 'custom_url'
  | 'frameworks'
  | 'ghana_pallbearers'
  | 'green'
  | 'kun_aguero'
  | 'multicolor'
  | 'orange'
  | 'pikachu'
  | 'pokemon'
  | 'yellow'
export type AnalyticsBackgroundSource = 'custom_url' | 'preset'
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
export type AnalyticsClaimResult = 'error' | 'late' | 'not_yet' | 'won'
/** How a room got from one game to the next. */
export type AnalyticsReplayPath = 'room_setup' | 'same_players'
export type AnalyticsSoundCatalog = 'extra' | 'standard'
export type AnalyticsSoundKey =
  | 'cardi_b_coronavirus'
  | 'chino_cirujano_pagaraprata'
  | 'friends_ready_to_rumble'
  | 'ghana_pallbearers'
  | 'guido_mira_la_repe'
  | 'guido_preparado_listo_ya'
  | 'kun_aguero_ojo_al_tejo'
  | 'patao_carton'
  | 'patao_coronabingo'
  | 'patao_ese_bolillero'
  | 'patao_linea'
  | 'riverito_cruzar_dedos'
  | 'simpsons_bingo'
  | 'simpsons_hundiste_acorazado'
  | 'susana_correctou'
  | 'tano_pasman_no'
  | 'the_office_no_god_no'
  | 'the_office_this_is_the_worst'
  | 'windows_error'

interface AnalyticsEventContext {
  schema_version: 'v1'
  ui_language: AnalyticsLanguage
}

interface TutorialEventParams extends AnalyticsEventContext {
  tutorial_language: AnalyticsLanguage
  tutorial_provider: 'self_hosted'
  tutorial_version: '2026-12-v4'
}

export interface AnalyticsEventMap {
  background_selected: AnalyticsEventContext & {
    background_key: AnalyticsBackgroundKey
    background_source: AnalyticsBackgroundSource
  }
  bingo_cage_result: AnalyticsEventContext & {
    spinner_mode: 'online' | 'physical'
  } & (
      | { result: 'animated' | 'reduced_motion' }
      | { reason: AnalyticsCageFailure; result: 'fallback' }
    )
  celebration_used: AnalyticsEventContext & {
    celebration_type: 'balloons' | 'confetti' | 'pallbearers'
    first_use_in_play: AnalyticsFirstUse
    play_number: number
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
    background_source: AnalyticsBackgroundSource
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
  room_created: AnalyticsEventContext & {
    room_created_date: string
  }
  room_restarted: AnalyticsEventContext & {
    first_restart: 'no' | 'yes'
    replay_path: AnalyticsReplayPath
    restart_number: number
    room_created_date: string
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
  sound_used: AnalyticsEventContext & {
    first_use_in_play: AnalyticsFirstUse
    play_number: number
    sound_catalog: AnalyticsSoundCatalog
    sound_key: AnalyticsSoundKey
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
