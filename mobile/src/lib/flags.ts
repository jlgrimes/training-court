import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { isPostHogTarget, type Scope } from './analytics';

/** PostHog feature flags the app knows about. */
export type FlagKey = 'tc-wrapped';
type Config = { token: string; project: string; development: boolean };

/**
 * Asks PostHog whether a feature is on for this player. Off unless PostHog clearly says yes. Throws when
 * PostHog can't be reached, so the caller keeps the last answer instead of saving a wrong "off".
 * Dev builds have every feature on. In PostHog, target one player with the `user_id` property.
 */
export function createFlagReader(config: Config, send: typeof fetch) {
  return async ([mode, userId]: Scope, key: FlagKey): Promise<boolean> => {
    if (config.development) return true;
    if (!isPostHogTarget(config) || mode !== 'live' || !userId) return false;
    const response = await send('https://us.i.posthog.com/flags?v=2', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: JSON.stringify({
        api_key: config.token, distinct_id: userId, geoip_disable: true,
        person_properties: { user_id: userId, platform: Platform.OS, app_version: Constants.expoConfig?.version ?? 'unknown' },
      }),
    });
    if (!response.ok) throw new Error(`Feature flags: ${response.status}`);
    const { flags, errorsWhileComputingFlags } = (await response.json()) as { flags?: Record<string, { enabled?: boolean }>; errorsWhileComputingFlags?: boolean };
    if (errorsWhileComputingFlags && !flags?.[key]) throw new Error('Feature flags: incomplete answer');
    return flags?.[key]?.enabled === true;
  };
}

export const readFlag = createFlagReader({
  token: process.env.EXPO_PUBLIC_POSTHOG_TOKEN ?? '',
  project: process.env.EXPO_PUBLIC_POSTHOG_PROJECT_ID ?? '',
  development: __DEV__,
}, fetch);
