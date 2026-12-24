/**
 * Every product event Training Court sends, on the website and in the app.
 * The same action has the same name everywhere: the `platform` property says where it happened.
 *
 * Name events `feature_action` and send each one once, after the thing actually happened.
 * Never add names, emails, screen names, decks, notes, logs or anything else people type.
 */
export const ANALYTICS_EVENTS = [
  // Opening Training Court
  'app_opened', 'app_foregrounded', 'account_created', 'sign_in_completed', 'sign_out_completed',
  // Battle logs
  'battle_logs_viewed', 'battle_log_viewed', 'log_import_opened', 'battle_log_imported',
  'battle_log_parse_failed', 'battle_log_save_failed', 'battle_log_edited', 'battle_log_deleted',
  'battle_log_notes_saved', 'battle_log_replay_started', 'battle_logs_sorted', 'battle_logs_more_loaded',
  // Tournaments
  'tournaments_viewed', 'tournament_viewed', 'tournament_editor_opened', 'tournament_created',
  'tournament_edited', 'tournament_deleted', 'tournament_notes_saved', 'tournament_hat_changed',
  'round_editor_opened', 'tournament_round_added', 'tournament_round_edited', 'tournament_round_deleted',
  'event_suggestions_viewed', 'event_suggestion_added',
  // Stats
  'stats_viewed', 'deck_stats_viewed',
  // Decklists
  'decklists_viewed', 'decklist_viewed', 'decklist_started', 'decklist_created', 'decklist_edited', 'decklist_deleted',
  'decklist_imported', 'decklist_copied',
  // Pocket
  'pocket_games_viewed', 'pocket_game_added',
  // Home, profile and preferences
  'home_viewed', 'profile_viewed', 'screen_name_saved', 'avatar_changed', 'game_preferences_saved',
  'app_language_changed', 'card_language_changed',
  // Wrapped
  'wrapped_opened', 'wrapped_finished', 'wrapped_saved', 'wrapped_shared',
  // Everything else
  'page_link_copied', 'friend_added', 'feedback_submitted',
  'app_banner_viewed', 'app_banner_clicked', 'app_banner_dismissed',
  'patreon_banner_viewed', 'patreon_banner_clicked', 'patreon_banner_dismissed',
] as const;

/** `app_foregrounded` means coming back after this long. Switching apps or tabs for a moment isn't a return. */
export const RETURN_AFTER_MS = 30 * 60 * 1000;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];
