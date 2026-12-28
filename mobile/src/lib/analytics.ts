import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { buildPostHogEvent, isTrainingCourtPostHog, POSTHOG_CAPTURE_URL, type AnalyticsEvent } from '@training-court/core';

export type Scope = readonly ['live' | 'demo', string | null];
type Config = { token: string; project: string; development: boolean };

/** Only the dedicated Training Court project, and only its public token. */
export const isPostHogTarget = (config: { token: string; project: string }) =>
  isTrainingCourtPostHog(config) && (Platform.OS === 'ios' || Platform.OS === 'android');

// Explicit capture only: no screen parameters, user-entered text or automatic recording.
export function createTracker(config: Config, send: typeof fetch) {
  const enabled = !config.development && isPostHogTarget(config);
  return ([mode, userId]: Scope, event: AnalyticsEvent, options?: { locked: boolean }) => {
    if (!enabled || mode !== 'live' || !userId) return;
    // Never make a successful save depend on the analytics network request.
    void send(POSTHOG_CAPTURE_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: buildPostHogEvent(config.token, userId, event, {
        platform: Platform.OS,
        ...(options?.locked ? { archetype_locked: 'true' } : {}),
        app_version: Constants.expoConfig?.version ?? 'unknown',
      }),
    }).catch(() => undefined);
  };
}

export const track = createTracker({
  token: process.env.EXPO_PUBLIC_POSTHOG_TOKEN ?? '',
  project: process.env.EXPO_PUBLIC_POSTHOG_PROJECT_ID ?? '',
  development: __DEV__ || process.env.EXPO_PUBLIC_TC_DEMO === '1',
}, fetch);
