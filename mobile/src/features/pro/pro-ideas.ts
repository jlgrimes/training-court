import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { t } from '@/i18n';
import { PRO_FEATURES, type ProFeature } from '@/lib/analytics';
import type { IconName } from '@/ui';

/**
 * "Coming soon" interest test for Training Court Pro. Nothing here is built or sold yet: the card
 * measures which idea players open and ask for, so the first Pro feature is picked from real demand.
 */
export type ProIdea = { feature: ProFeature; icon: IconName; title: string; summary: string; detail: string };

export const proIdeas = (): ProIdea[] => [
  {
    feature: 'event_prep',
    icon: 'trophy',
    title: t('mobile.pro.eventPrep.title', 'Event prep'),
    summary: t('mobile.pro.eventPrep.summary', 'Which deck to bring and what to practice before your next event.'),
    detail: t('mobile.pro.eventPrep.detail', 'Pick an upcoming event and get a plan from your own results: your best deck for the expected field, your weakest matchups, and what to test first.'),
  },
  {
    feature: 'trends',
    icon: 'chart-bar-decreasing',
    title: t('mobile.pro.trends.title', 'Trends & seasons'),
    summary: t('mobile.pro.trends.summary', 'Your win rate over time, by format, deck and season.'),
    detail: t('mobile.pro.trends.detail', 'See whether you are improving: win rate over time, season recaps, and how each version of a deck performed against the matchups you play most.'),
  },
  {
    feature: 'ai_review',
    icon: 'sparkles',
    title: t('mobile.pro.aiReview.title', 'AI game review'),
    summary: t('mobile.pro.aiReview.summary', 'Turning points and misplays from your imported battle logs.'),
    detail: t('mobile.pro.aiReview.detail', 'Get a turn-by-turn review of an imported battle log: the turns that decided the game, likely misplays, and what to try next time.'),
  },
];

export const isProFeature = (x: unknown): x is ProFeature => typeof x === 'string' && (PRO_FEATURES as readonly string[]).includes(x);

const KEY = 'tc.pro.waitlist.v1';

/** Ideas this device asked for early access to (local only; the request itself is sent as an analytics event). */
export function useProWaitlist() {
  const [joined, setJoined] = useState<ProFeature[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        const list: unknown = v ? JSON.parse(v) : [];
        if (Array.isArray(list)) setJoined(list.filter(isProFeature));
      })
      .catch(() => {});
  }, []);
  const join = useCallback((feature: ProFeature) => {
    setJoined((prev) => {
      if (prev.includes(feature)) return prev;
      const next = [...prev, feature];
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);
  return { joined, join };
}
