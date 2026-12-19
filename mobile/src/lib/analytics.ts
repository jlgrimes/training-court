import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type Scope = readonly ['live' | 'demo', string | null];
type Config = { token: string; project: string; development: boolean };
type Event = 'tournament_created' | 'tournament_edited' | 'tournament_round_added' | 'tournament_round_edited'
  | 'battle_log_imported' | 'battle_log_save_failed' | 'stats_viewed' | 'deck_stats_viewed'
  | 'battle_logs_viewed' | 'battle_log_viewed' | 'tournaments_viewed' | 'tournament_viewed'
  | 'log_import_opened' | 'tournament_editor_opened' | 'round_editor_opened' | 'profile_viewed'
  | 'sign_in_completed' | 'app_opened' | 'app_foregrounded'
  | 'pro_teaser_viewed' | 'pro_feature_opened' | 'pro_waitlist_joined';

/** Pro ideas in the "coming soon" interest test. A fixed list, never user text. */
export const PRO_FEATURES = ['event_prep', 'trends', 'ai_review'] as const;
export type ProFeature = (typeof PRO_FEATURES)[number];
type Props = { feature?: ProFeature };

// Explicit capture only: no screen parameters, user-entered text or automatic recording.
export function createTracker(config: Config, send: typeof fetch) {
  const enabled = !config.development && config.project === '826101' && /^phc_[a-zA-Z0-9_-]+$/.test(config.token)
    && (Platform.OS === 'ios' || Platform.OS === 'android');
  return ([mode, userId]: Scope, event: Event, props?: Props) => {
    if (!enabled || mode !== 'live' || !userId) return;
    const feature = props?.feature && (PRO_FEATURES as readonly string[]).includes(props.feature) ? { feature: props.feature } : {};
    // Never make a successful save depend on the analytics network request.
    void send('https://us.i.posthog.com/i/v0/e/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: JSON.stringify({
        api_key: config.token, event, distinct_id: userId,
        properties: { platform: Platform.OS, app_version: Constants.expoConfig?.version ?? 'unknown', $geoip_disable: true, ...feature },
      }),
    }).catch(() => undefined);
  };
}

export const track = createTracker({
  token: process.env.EXPO_PUBLIC_POSTHOG_TOKEN ?? '',
  project: process.env.EXPO_PUBLIC_POSTHOG_PROJECT_ID ?? '',
  development: __DEV__ || process.env.EXPO_PUBLIC_TC_DEMO === '1',
}, fetch);
