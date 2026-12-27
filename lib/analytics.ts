import {
  buildPostHogEvent,
  isTrainingCourtPostHog,
  POSTHOG_CAPTURE_URL,
} from '../packages/core/src/analytics/posthog';
import type { AnalyticsEvent } from '../packages/core/src/analytics/events';
import type { GameId } from './game-preferences';

type Config = { token: string; project: string };
type Options = {
  /** Only for events sent before or after the signed-in session exists. */
  userId?: string;
  /** Pocket and the TCG share tournament events. No game on an event means the TCG, like the app. */
  game?: GameId;
  locked?: boolean;
};

const device = () => (window.matchMedia?.('(max-width: 767px)').matches ? 'phone' : 'computer');

/**
 * The website's half of the shared analytics: same project, event names and account ID as the app.
 * Signed-in players only. Sends nothing unless both settings are present (production only).
 */
export function createWebTracker(config: Config, send: typeof fetch) {
  const enabled = isTrainingCourtPostHog(config);
  // Undefined until the saved session has been checked. Null means signed out.
  let signedInUser: string | null | undefined;
  let waiting: Array<[AnalyticsEvent, Options]> = [];

  const trackEvent = (event: AnalyticsEvent, options: Options = {}) => {
    if (!enabled) return;
    const player = options.userId ?? signedInUser;
    if (player === undefined) {
      waiting.push([event, options]);
      return;
    }
    if (!player) return;
    const { game } = options;
    try {
      void send(POSTHOG_CAPTURE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        // Several actions leave the page straight after saving; keepalive lets the event finish.
        keepalive: true,
        body: buildPostHogEvent(config.token, player, event, {
          platform: 'web',
          device: device(),
          ...(options.locked ? { archetype_locked: 'true' } : {}),
          ...(game && game !== 'pokemon-tcg' ? { game } : {}),
        }),
      }).catch(() => undefined);
    } catch {
      // Analytics must never break the page.
    }
  };

  return {
    trackEvent,
    currentUser: () => signedInUser ?? undefined,
    identify: (userId: string | null) => {
      signedInUser = userId;
      const held = waiting;
      waiting = [];
      held.forEach(([event, options]) => trackEvent(event, options));
    },
  };
}

const tracker = createWebTracker(
  {
    token: process.env.NEXT_PUBLIC_POSTHOG_TOKEN ?? '',
    project: process.env.NEXT_PUBLIC_POSTHOG_PROJECT_ID ?? '',
  },
  (...args) => fetch(...args),
);

export const trackEvent = tracker.trackEvent;
export const identifyAnalyticsUser = tracker.identify;
export const getAnalyticsUser = tracker.currentUser;
