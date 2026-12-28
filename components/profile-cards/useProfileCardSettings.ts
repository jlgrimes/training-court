'use client';

import useSWR from 'swr';
import { createClient } from '../../utils/supabase/client';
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
    if (entry.usd !== undefined) {
      const cents = entry.usd ? Math.round(Number(entry.usd) * 100) : undefined;
      if (cents != null && (!Number.isSafeInteger(cents) || cents < 0 || cents > 999999900)) throw new Error('Invalid prize');
      award.cents = cents;
    }
    if (award.points == null && award.cents == null) delete awards[id];
    else awards[id] = award;
  }
  return awards;
}

type CardRow = { settings: CardSettings; revision: number };

export async function loadCard(userId: string, game: GameId): Promise<CardRow> {
  const client = createClient();
  const { data, error } = await client.from('season_cards').select('settings,revision')
    .eq('user_id', userId).eq('game', game).maybeSingle<CardRow>();
  if (error) throw error;
  if (data) return data;

  // Only seed a missing card. Never replace a newer device's settings.
  let legacy: CardSettings | null = null;
  try { legacy = JSON.parse(localStorage.getItem(`season-card:${userId}:${game}`) || 'null'); }
  catch { /* Storage may be unavailable. */ }
  if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return { settings: {}, revision: 0 };
  const imported = await client.from('season_cards')
    .insert({ user_id: userId, game, settings: legacy }).select('settings,revision').single<CardRow>();
  if (imported.error?.code === '23505') {
    const winner = await client.from('season_cards').select('settings,revision')
      .eq('user_id', userId).eq('game', game).single<CardRow>();
    if (winner.error) throw winner.error;
    return winner.data;
  }
  if (imported.error) throw imported.error;
  return imported.data;
}

export async function writeCard(userId: string, game: GameId, current: CardRow, patch: CardSettings, edits: AwardEdits) {
  const settings = { ...current.settings, ...patch, awards: mergeAwards(current.settings.awards, edits) };
  const table = createClient().from('season_cards');
  // A stale revision must fail instead of silently replacing another device's CP.
  const query = current.revision
    ? table.update({ settings, revision: current.revision + 1 })
        .eq('user_id', userId).eq('game', game).eq('revision', current.revision)
    : table.insert({ user_id: userId, game, settings });
  const { data, error } = await query.select('settings,revision').single<CardRow>();
  if (error) throw error;
  return data;
}

export function useProfileCardSettings(userId: string, game: GameId) {
  const { data, error, mutate } = useSWR(userId ? ['profile-card', userId, game] : null,
    () => loadCard(userId, game), { errorRetryCount: 1 });

  async function saveSettings(patch: CardSettings, edits: AwardEdits = {}) {
    if (!data) throw new Error('Card unavailable');
    try {
      await mutate(writeCard(userId, game, data, patch, edits), { revalidate: false });
    } catch (error) {
      // Refresh the revision before offering a retry. Keep the unsaved draft open.
      await mutate();
      throw error;
    }
  }

  return { settings: data?.settings ?? {}, revision: data?.revision, error, retry: mutate, saveSettings };
}
