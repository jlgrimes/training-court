import { createClient } from '../../utils/supabase/client';
import type { GameId } from '@/lib/game-preferences';
import { seasonFor, type Period, type SeasonEvent } from './season';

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
        ? 'id,name,date_from,placement,rounds:pocket_tournament_rounds(result)'
        : 'id,name,date_from,placement,rounds:"tournament rounds"(result)')
      .eq('user', userId)
      .eq('rounds.user', userId)
      .gte('date_from', start)
      .lte('date_from', through + 'T23:59:59.999999Z')
      .order('date_from', { ascending: false })
      .order('id')
      .range(offset, offset + size - 1)
      .returns<SeasonEvent[]>();
    if (error) throw error;
    events.push(...(data ?? []));
    if (!data || data.length < size) return events;
  }
}
