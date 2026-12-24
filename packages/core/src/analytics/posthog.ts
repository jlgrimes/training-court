import type { AnalyticsEvent } from './events';

export const POSTHOG_CAPTURE_URL = 'https://us.i.posthog.com/i/v0/e/';

/** Only the dedicated Training Court project, and only its public token. */
export const isTrainingCourtPostHog = (config: { token: string; project: string }) =>
  config.project === '826101' && /^phc_[a-zA-Z0-9_-]+$/.test(config.token);

/** The whole request body. Properties are fixed values set by us, never something a player typed. */
export const buildPostHogEvent = (
  token: string,
  userId: string,
  event: AnalyticsEvent,
  properties: { platform: string } & Record<string, string>,
) => JSON.stringify({
  api_key: token, event, distinct_id: userId, properties: { ...properties, $geoip_disable: true },
});
