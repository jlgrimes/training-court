import { parseStoredBattleLog, type BattleLog } from '@training-court/core';
import { useMemo } from 'react';

import { useLog, useUserData } from '@/data/queries';
import { t } from '@/i18n';
import { dayLabel, timeLabel } from '@/lib/dates';
import { size } from '@/ui';

import { turnOrderLabel } from './log-card';

type Parsed = { log: BattleLog } | { error: string };
const cache = new WeakMap<object, Map<string | null, Parsed>>();

/** Parse a stored log once per row and screen name, so the nav header and the body share one parse. */
function parseCached(row: Parameters<typeof parseStoredBattleLog>[0], screenName: string | null): Parsed {
  let byName = cache.get(row);
  if (!byName) cache.set(row, (byName = new Map()));
  let hit = byName.get(screenName);
  if (!hit) {
    try {
      hit = { log: parseStoredBattleLog(row, screenName) };
    } catch (e) {
      hit = { error: String(e instanceof Error ? e.message : e) };
    }
    byName.set(screenName, hit);
  }
  return hit;
}

export function useParsedLog(id: string) {
  const log = useLog(id);
  const user = useUserData();
  const screenName = user.data?.live_screen_name ?? null;
  const parsed = useMemo(() => (log.data ? parseCached(log.data, screenName) : null), [log.data, screenName]);
  return { log, parsed };
}

/** "Went first · SVI-MEG · 19 turns · Today at 12:57 PM": the subtitle under the matchup. */
export function logMeta(row: { turn_order: string | null; format: string | null; created_at: string }, log: BattleLog) {
  const turns = Math.max(0, log.sections.length - 1);
  return [turnOrderLabel(row.turn_order), row.format, turns ? t('mobile.import.turns', '{count} turns', { count: turns }) : null, t('mobile.logs.dayAtTime', '{day} at {time}', { day: dayLabel(row.created_at), time: timeLabel(row.created_at) })].filter(Boolean).join(' · ');
}

/**
 * 28pt (84px at 3x): sprites scale by whole numbers to stay crisp, and wide ones (Dragapult is 41px)
 * need 82px to reach 2x like the taller ones (Gardevoir), or they stay 1x and look tiny.
 */
export const HEADER_SPRITE = size.sprite.sm - 4;
