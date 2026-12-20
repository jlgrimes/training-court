import type { Tables } from '@/database.types';
import type { PlayCard } from '@/lib/riftbound-scans';
import { createClient } from '@/utils/supabase/client';

export type Game = Tables<'riftbound_tournament_games'>;
export type Round = Tables<'riftbound_tournament_rounds'> & { games: Game[] };
export type EventRow = Tables<'riftbound_tournaments'> & { rounds: Round[] };
export type Choices = { cards: PlayCard[]; archetypes: Record<string, string>; admin: boolean };

export async function catalog(seed = false): Promise<Choices> {
  const response = await fetch('/api/riftbound/cards', seed
    ? { method: 'POST', headers: { 'X-Riftbound-Action': 'import' } }
    : { cache: 'no-store' });
  if (!response.ok) throw Error('catalog');
  return response.json();
}

export async function history(userId: string): Promise<EventRow[]> {
  const { data, error } = await createClient().from('riftbound_tournaments')
    .select('*,rounds:riftbound_tournament_rounds(*,games:riftbound_tournament_games(*))')
    .eq('user_id', userId).order('date_from', { ascending: false })
    .order('created_at', { ascending: false }).returns<EventRow[]>();
  if (error || !data) throw Error('history');
  data.forEach(event => {
    event.rounds.sort((a, b) => a.round_num - b.round_num);
    event.rounds.forEach(round => round.games.sort((a, b) => a.game_num - b.game_num));
  });
  return data;
}

export function record(rounds: Round[]) {
  return ['W', 'L', 'T'].map(r => rounds.filter(row => row.match_result === r).length).join('–');
}

export const today = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
