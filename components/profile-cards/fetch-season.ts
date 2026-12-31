import { createClient } from '../../utils/supabase/client';
import type { GameId } from '@/lib/game-preferences';
import { seasonFor, type Period, type SeasonSummary, type SeasonEvent } from './season';

export async function fetchSeason(userId: string, game: GameId, today: string, period?: Period) {
  const { start, through } = seasonFor(game, today, period);
  if (through < start) return [];

  const client = createClient();
  const pocket = game === 'pokemon-pocket';
  const events: SeasonEvent[] = [];
  // Page the season separately from Home's five-event preview. Only fetch the
  // fields needed for the card, omitting private deck columns and event notes.
  const size = 200;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client
      .from(pocket ? 'pocket_tournaments' : 'tournaments')
      .select(pocket ? 'id,name,date_from,money_earned' : 'id,name,date_from,money_earned,championship_points')
      .eq('user', userId)
      .gte('date_from', start)
      .lte('date_from', through + 'T23:59:59.999999Z')
      .order('date_from', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + size - 1)
      .returns<SeasonEvent[]>();
    if (error) throw error;
    events.push(...(data ?? []));
    if (!data || data.length < size) return events;
  }
}

export const emptySummary: SeasonSummary = { tournaments: 0, points: 0, cents: 0, groups: [] };

export async function fetchSummary(game: GameId, start: string, through: string, rounds: boolean, logs: boolean) {
  if (through < start) return emptySummary;
  const until = new Date(through + 'T00:00:00');
  until.setDate(until.getDate() + 1);
  const { data, error } = await createClient().rpc('profile_card_summary', {
    p_game: game, p_start: start, p_through: through,
    p_log_start: new Date(start + 'T00:00:00').toISOString(), p_log_end: until.toISOString(),
    p_rounds: rounds, p_logs: logs,
  });
  if (error) throw error;
  if (!Array.isArray(data?.groups) || !Number.isFinite(data.points) ||
      !Number.isFinite(data.cents) || !Number.isFinite(data.tournaments) ||
      !data.groups.every((group: SeasonSummary['groups'][number]) =>
        Array.isArray(group?.result) && Number.isSafeInteger(group.n))) {
    throw new Error('Invalid season summary');
  }
  return data as SeasonSummary;
}
