'use client';

import { useMemo, useSyncExternalStore } from 'react';
import type { GameId } from '@/lib/game-preferences';
import type { CardSettings } from './season';

export type AwardEdits = Record<string, { points?: string; usd?: string }>;

export function mergeAwards(current: CardSettings['awards'], edits: AwardEdits) {
  const awards = { ...current };
  for (const [id, entry] of Object.entries(edits)) {
    const award = { ...awards[id] };
    if (entry.points !== undefined) {
      const points = entry.points ? Number(entry.points) : undefined;
      if (points != null && (!Number.isInteger(points) || points < 0 || points > 9999)) throw new Error('Invalid CP');
      award.points = points;
    }
    if (entry.usd !== undefined) award.cents = entry.usd ? Math.round(Number(entry.usd) * 100) : undefined;
    if (award.points == null && award.cents == null) delete awards[id];
    else awards[id] = award;
  }
  return awards;
}

function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh);
  window.addEventListener('season-card-change', refresh);
  return () => {
    window.removeEventListener('storage', refresh);
    window.removeEventListener('season-card-change', refresh);
  };
}

function parse(raw: string | null): CardSettings {
  try { return JSON.parse(raw || '{}') ?? {}; } catch { return {}; }
}

export function useCardSettings(userId: string, game: GameId) {
  const key = `season-card:${userId}:${game}`;
  const raw = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key); } catch { return null; }
  }, () => null);
  const settings = useMemo(() => parse(raw), [raw]);

  function saveSettings(patch: CardSettings, edits: AwardEdits = {}) {
    // Re-read before writing so an open editor cannot undo another tournament's CP.
    const latest = parse(localStorage.getItem(key));
    const next = { ...latest, ...patch, awards: mergeAwards(latest.awards, edits) };
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event('season-card-change'));
  }

  return { settings, saveSettings };
}
