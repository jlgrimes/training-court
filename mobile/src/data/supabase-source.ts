import {
  attachPocketTournamentDecks,
  attachTournamentDecks,
  getRecord,
  POCKET_TOURNAMENT_COLUMNS,
  TOURNAMENT_COLUMNS,
} from '@training-court/core';

import { supabase } from '@/lib/supabase';

import type { DataSource, Game, LogListItem, LogRow, PocketGame, Round, Tournament, UserData } from './types';

const LOG_LIST_COLUMNS = 'id,created_at,user,archetype,opp_archetype,result,turn_order,format,decklist_id,notes';
const ROUND_COLUMNS = 'id,created_at,tournament,round_num,result,deck,turn_orders,match_end_reason';

const tables = {
  ptcg: { tournaments: 'tournaments', rounds: 'tournament rounds', columns: TOURNAMENT_COLUMNS },
  pocket: { tournaments: 'pocket_tournaments', rounds: 'pocket_tournament_rounds', columns: POCKET_TOURNAMENT_COLUMNS },
} as const;

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

async function withDecks<T extends { id: string }>(game: Game, rows: T[]): Promise<(T & { deck: string | null })[]> {
  return game === 'ptcg' ? attachTournamentDecks(supabase, rows) : attachPocketTournamentDecks(supabase, rows);
}

export const supabaseSource: DataSource = {
  async listLogs(userId) {
    return check(await supabase.from('logs').select(LOG_LIST_COLUMNS).eq('user', userId).order('created_at', { ascending: false }).limit(500)) as unknown as LogListItem[];
  },

  async getLog(id) {
    return check(await supabase.from('logs').select('*').eq('id', id).maybeSingle()) as LogRow | null;
  },

  async getUserData(userId) {
    return check(await supabase.from('user data').select('id,live_screen_name').eq('id', userId).maybeSingle()) as UserData | null;
  },

  async importLog(userId, input) {
    // Same insert as the website's AddBattleLogInput.
    const saved = check(
      await supabase
        .from('logs')
        .insert({
          user: userId,
          archetype: input.archetype,
          opp_archetype: input.oppArchetype,
          decklist_id: null,
          log: input.log,
          turn_order: input.turnOrder,
          result: input.result,
          format: input.format || 'Standard',
        })
        .select('id')
        .single(),
    ) as { id: string };

    const name = input.playerName.trim();
    const { error } = await supabase.from('user data').update({ live_screen_name: name }).eq('id', userId);
    return { id: saved.id, usernameSaved: !error };
  },

  async listTournaments(userId, game) {
    const t = tables[game];
    const [rows, rounds] = await Promise.all([
      supabase.from(t.tournaments).select(t.columns).eq('user', userId).order('date_from', { ascending: false }).then(check),
      supabase.from(t.rounds).select('tournament,result').eq('user', userId).then(check),
    ]);
    const byTournament = new Map<string, { result: string[] }[]>();
    for (const r of (rounds ?? []) as unknown as { tournament: string; result: string[] }[]) {
      const list = byTournament.get(r.tournament) ?? [];
      list.push({ result: r.result ?? [] });
      byTournament.set(r.tournament, list);
    }
    const withDeck = await withDecks(game, (rows ?? []) as unknown as Omit<Tournament, 'deck'>[]);
    return withDeck.map((row) => {
      const list = byTournament.get(row.id) ?? [];
      return { ...row, record: getRecord(list), roundCount: list.length };
    });
  },

  async getTournament(id, game) {
    const t = tables[game];
    const [row, rounds] = await Promise.all([
      supabase.from(t.tournaments).select(t.columns).eq('id', id).maybeSingle().then(check),
      supabase.from(t.rounds).select(ROUND_COLUMNS).eq('tournament', id).order('round_num', { ascending: true }).then(check),
    ]);
    if (!row) return null;
    const [tournament] = await withDecks(game, [row as unknown as Omit<Tournament, 'deck'>]);
    return { tournament, rounds: (rounds ?? []) as unknown as Round[] };
  },

  async listPocketGames(userId) {
    return check(await supabase.from('pocket_games').select('id,created_at,deck,opp_deck,result').eq('user', userId).order('created_at', { ascending: false }).limit(500)) as PocketGame[];
  },
};
