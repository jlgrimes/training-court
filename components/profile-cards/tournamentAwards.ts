import useSWR, { type useSWRConfig } from 'swr';
import { createClient } from '../../utils/supabase/client';
import type { GameId } from '@/lib/game-preferences';

type CacheMutator = ReturnType<typeof useSWRConfig>['mutate'];

export type Awards = { championship_points?: number | null; money_earned: number | null };
export type AwardDraft = { points?: string; usd?: string };
export type AwardEdits = Record<string, AwardDraft>;

export function awardChanges(game: GameId, draft: AwardDraft): Partial<Awards> {
  const changes: Partial<Awards> = {};
  if (game === 'pokemon-tcg' && draft.points !== undefined) {
    if (draft.points && !/^\d{1,4}$/.test(draft.points)) throw new Error('Invalid CP');
    changes.championship_points = draft.points === '' ? null : Number(draft.points);
  }
  if (draft.usd !== undefined) {
    const dollars = Number(draft.usd);
    if (draft.usd && (!/^\d+(\.\d{1,2})?$/.test(draft.usd) || dollars > 9999999)) throw new Error('Invalid prize');
    changes.money_earned = draft.usd === '' ? null : dollars;
  }
  return changes;
}

const table = (game: GameId) => game === 'pokemon-pocket' ? 'pocket_tournaments' : 'tournaments';
const awardKey = (game: GameId, id: string) => ['tournament-awards', game, id] as const;

export function useTournamentAwards(game: GameId, id: string, enabled: boolean) {
  return useSWR(enabled ? awardKey(game, id) : null, async () => {
    const columns = game === 'pokemon-pocket' ? 'money_earned' : 'championship_points,money_earned';
    const { data, error } = await createClient().from(table(game)).select(columns).eq('id', id).single<Awards>();
    if (error) throw error;
    return data;
  }, { errorRetryCount: 1 });
}

// Both editors write only touched award columns. A concurrent change to a
// different field (e.g. prize money while editing CP) must survive.
export async function saveTournament(mutate: CacheMutator, game: GameId, userId: string, id: string, draft: AwardDraft,
  original: Partial<Awards>, details: Record<string, unknown> = {}) {
  const changes = awardChanges(game, draft);
  const query = createClient().from(table(game)).update({ ...details, ...changes }).eq('id', id).eq('user', userId);
  for (const field of Object.keys(changes) as (keyof Awards)[]) {
    const previous = original[field];
    if (previous == null) query.is(field, null);
    else query.eq(field, previous);
  }
  const { error } = await query.select('id').single();
  if (error) throw error;
  await mutate(awardKey(game, id), (cached: Awards | undefined) =>
    cached ? { ...cached, ...changes } : undefined, { revalidate: false });
}

export function refreshProfileTotals(mutate: CacheMutator, userId: string, game: GameId) {
  return mutate(key => Array.isArray(key) && key[1] === userId && key[2] === game &&
    ['season-summary', 'season-logs', 'season-awards'].includes(key[0]));
}
