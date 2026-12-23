import { createClient } from '../../utils/supabase/client';
import type { GameId } from '@/lib/game-preferences';
import { seasonFor, type Period, type SeasonLog, type SeasonEvent } from './season';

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
      .select(pocket
        ? 'id,name,date_from,rounds:pocket_tournament_rounds(result,round_num)'
        : 'id,name,date_from,rounds:"tournament rounds"(result,round_num)')
      .eq('user', userId)
      .eq('rounds.user', userId)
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

export async function fetchSeasonLogs(userId: string, start: string, through: string) {
  if (through < start) return [];
  const client = createClient();
  const results: SeasonLog[] = [];
  const until = new Date(through + 'T00:00:00');
  until.setDate(until.getDate() + 1);
  const size = 1000;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client.from('logs')
      .select('result,created_at')
      .eq('user', userId)
      .gte('created_at', new Date(start + 'T00:00:00').toISOString())
      .lt('created_at', until.toISOString())
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + size - 1);
    if (error) throw error;
    for (const { result, created_at } of data ?? []) {
      if (result === 'W' || result === 'L' || result === 'T') results.push({ result, created_at });
    }
    if (!data || data.length < size) return results;
  }
}
