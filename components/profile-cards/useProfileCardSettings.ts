'use client';

import useSWR from 'swr';
import { createClient } from '../../utils/supabase/client';
import type { GameId } from '@/lib/game-preferences';
import type { CardSettings } from './season';

// Old browser cards and migrated rows can still contain an awards backup.
// Only tournament columns are authoritative after the manual cutover.
function preferences({ awards: _backup, ...settings }: CardSettings & { awards?: unknown }): CardSettings {
  return settings;
}

type CardRow = { settings: CardSettings; revision: number };

export async function loadCard(userId: string, game: GameId): Promise<CardRow> {
  const client = createClient();
  const { data, error } = await client.from('profile_cards').select('settings,revision')
    .eq('user_id', userId).eq('game', game).maybeSingle<CardRow>();
  if (error) throw error;
  if (data) return { ...data, settings: preferences(data.settings) };

  // Only seed a missing card. Never replace a newer device's settings.
  let legacy: CardSettings | null = null;
  try { legacy = JSON.parse(localStorage.getItem(`season-card:${userId}:${game}`) || 'null'); }
  catch { /* Storage may be unavailable. */ }
  if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return { settings: {}, revision: 0 };
  const imported = await client.from('profile_cards')
    .insert({ user_id: userId, game, settings: preferences(legacy) }).select('settings,revision').single<CardRow>();
  if (imported.error?.code === '23505') {
    const winner = await client.from('profile_cards').select('settings,revision')
      .eq('user_id', userId).eq('game', game).single<CardRow>();
    if (winner.error) throw winner.error;
    return { ...winner.data, settings: preferences(winner.data.settings) };
  }
  if (imported.error) throw imported.error;
  return imported.data;
}

export async function writeCard(userId: string, game: GameId, current: CardRow, patch: CardSettings) {
  const settings = { ...preferences(current.settings), ...patch };
  const table = createClient().from('profile_cards');
  // A stale revision must fail instead of silently replacing another device's preferences.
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

  async function saveSettings(patch: CardSettings) {
    if (!data) throw new Error('Card unavailable');
    try {
      await mutate(writeCard(userId, game, data, patch), { revalidate: false });
    } catch (error) {
      // Refresh the revision before offering a retry. Keep the unsaved draft open.
      await mutate();
      throw error;
    }
  }

  return { settings: data?.settings ?? {}, revision: data?.revision, error, retry: mutate, saveSettings };
}
