import {
  attachTournamentDecks,
  collapseExactDuplicateRounds,
  currentLogFormat,
  exactRoundCopyIds,
  getRecord,
  ROUND_COPY_COLUMNS,
  TOURNAMENT_COLUMNS,
  toUtcNoon,
  type WrappedLog,
} from '@training-court/core';

import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';

import { LOG_PAGE_SIZE } from './paging';
import { RoundConflictError, type DataSource, type Game, type LogListItem, type LogRow, type MatchupAggregateRow, type Round, type Tournament, type UserData } from './types';
import { t } from '@/i18n';

/** Midnight (device time zone) of the day an ISO time falls on, as ISO: the same days the list groups by. */
export function startOfLocalDay(iso: string) {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
}

const LOG_LIST_COLUMNS = 'id,created_at,user,archetype,opp_archetype,result,turn_order,format,decklist_id,notes';
// Every column the exact-copy check compares (collapseExactDuplicateRounds).
const ROUND_COLUMNS = ROUND_COPY_COLUMNS;

const tables = {
  ptcg: { tournaments: 'tournaments', rounds: 'tournament rounds', columns: TOURNAMENT_COLUMNS },
} as const;

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/**
 * The round plus its hidden exact copies (saved twice before rounds were unique; see
 * collapseExactDuplicateRounds). Edits and deletes cover all of them, so no copy reappears as a
 * second round with the old result.
 */
async function roundAndCopyIds(game: Game, tournamentId: string, roundId: string) {
  const rows = check(await supabase.from(tables[game].rounds).select(ROUND_COLUMNS).eq('tournament', tournamentId)) as unknown as Round[];
  return exactRoundCopyIds(rows, roundId);
}

/** Rows PostgREST returns per request; longer results are cut off without an error. */
const PAGE = 1000;

/** Every row of a query. `page` must order by a unique column so pages never skip or repeat rows. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const next = check(await page(rows.length, rows.length + PAGE - 1)) as T[];
    rows.push(...next);
    if (next.length < PAGE) return rows;
  }
}

async function withDecks<T extends { id: string }>(game: Game, rows: T[]): Promise<(T & { deck: string | null })[]> {
  void game;
  return attachTournamentDecks(supabase, rows);
}

export const supabaseSource: DataSource = {
  async listLogs(userId) {
    return check(await supabase.from('logs').select(LOG_LIST_COLUMNS).eq('user', userId).order('created_at', { ascending: false }).limit(500)) as unknown as LogListItem[];
  },

  async listLogsPage(userId, before) {
    let page = supabase.from('logs').select(LOG_LIST_COLUMNS).eq('user', userId);
    if (before) page = page.lt('created_at', before);
    const rows = check(await page.order('created_at', { ascending: false }).limit(LOG_PAGE_SIZE)) as unknown as LogListItem[];
    if (rows.length < LOG_PAGE_SIZE) return { logs: rows, next: null };
    // Finish the oldest (local) day on this page, so the list's day groups and their game counts are complete.
    const oldest = rows[rows.length - 1].created_at;
    const dayStart = startOfLocalDay(oldest);
    const rest = check(
      await supabase.from('logs').select(LOG_LIST_COLUMNS).eq('user', userId).lte('created_at', oldest).gte('created_at', dayStart).order('created_at', { ascending: false }),
    ) as unknown as LogListItem[];
    const seen = new Set(rows.map((r) => r.id));
    return { logs: [...rows, ...rest.filter((r) => !seen.has(r.id))], next: dayStart };
  },

  async getLog(id) {
    if (!id) return null;
    return check(await supabase.from('logs').select('*').eq('id', id).maybeSingle()) as LogRow | null;
  },

  async getUserData(userId) {
    return check(await supabase.from('user data').select('id,live_screen_name,avatar').eq('id', userId).maybeSingle()) as UserData | null;
  },

  async saveAvatar(userId, avatar) {
    // Same upsert as the website's AvatarDropdownMenu.
    check(await supabase.from('user data').upsert({ id: userId, avatar }));
  },

  async getName(userId) {
    const row = check(await supabase.from('player_names').select('name').eq('id', userId).maybeSingle()) as { name: string } | null;
    return row?.name ?? null;
  },

  async saveName(userId, name) {
    const table = supabase.from('player_names');
    check(await (name ? table.upsert({ id: userId, name }) : table.delete().eq('id', userId)));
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
          format: input.format || currentLogFormat,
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
      supabase.from(t.rounds).select(ROUND_COLUMNS).eq('user', userId).then(check),
    ]);
    const byTournament = new Map<string, { result: string[] }[]>();
    // Exact copies of a round saved twice count once in the record and the round count.
    for (const r of collapseExactDuplicateRounds((rounds ?? []) as unknown as Round[])) {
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
    if (!id) return null;
    const t = tables[game];
    const [row, rounds] = await Promise.all([
      supabase.from(t.tournaments).select(t.columns).eq('id', id).maybeSingle().then(check),
      supabase.from(t.rounds).select(ROUND_COLUMNS).eq('tournament', id).order('round_num', { ascending: true }).then(check),
    ]);
    if (!row) return null;
    const [tournament] = await withDecks(game, [row as unknown as Omit<Tournament, 'deck'>]);
    return { tournament, rounds: collapseExactDuplicateRounds((rounds ?? []) as unknown as Round[]) };
  },


  async saveTournament(userId, game, input) {
    // Mirrors TournamentCreate / TournamentEditDialog on the website.
    const t = tables[game];
    const details = {
      name: input.name.trim(),
      date_from: toUtcNoon(input.dateFrom),
      date_to: toUtcNoon(input.dateTo),
      category: input.category,
      placement: input.placement,
      format: input.format,
    };
    if (input.id) {
      const changes = input.deck === undefined ? details : { ...details, deck: input.deck };
      check(await supabase.from(t.tournaments).update(changes).eq('id', input.id));
      return { id: input.id };
    }
    const rows = check(await supabase.from(t.tournaments).insert({ ...details, user: userId }).select('id')) as { id: string }[];
    const id = rows[0].id;
    if (input.deck !== undefined) {
      // Same write as AddTournamentArchetype (no select: deck columns aren't client-readable).
      check(await supabase.from(t.tournaments).update({ deck: input.deck }).eq('id', id));
    }
    return { id };
  },

  async saveRound(userId, game, tournamentId, input) {
    // Mirrors TournamentRoundEdit on the website.
    const t = tables[game];
    const details = { result: input.result, deck: input.deck, match_end_reason: input.matchEndReason, turn_orders: input.turnOrders };
    if (input.id) {
      const ids = await roundAndCopyIds(game, tournamentId, input.id);
      check(await supabase.from(t.rounds).update(details).in('id', ids).eq('tournament', tournamentId));
      return;
    }
    const { error } = await supabase.from(t.rounds).insert({ ...details, id: input.newId, tournament: tournamentId, round_num: input.roundNum, user: userId });
    if (error?.code === '23505') {
      const current = check(await supabase.from(t.rounds).select('id').eq('tournament', tournamentId)) as { id: string }[];
      // A retry can arrive after the first request saved but lost its response.
      throw new RoundConflictError(current.some((r) => r.id === input.newId));
    }
    if (error) throw new Error(error.message);
  },

  async updateLogDecks(id, archetype, oppArchetype) {
    check(await supabase.from('logs').update({ archetype: archetype ?? '', opp_archetype: oppArchetype ?? '' }).eq('id', id));
  },

  async updateLogNotes(id, notes) {
    check(await supabase.from('logs').update({ notes }).eq('id', id));
  },

  async updateTournamentNotes(id, game, notes) {
    check(await supabase.from(tables[game].tournaments).update({ notes }).eq('id', id));
  },

  async getMatchups() {
    // Same RPC as the website's /api/stats/user-matchups route (scoped to the signed-in user by auth.uid()).
    return (check(await supabase.rpc('get_authenticated_user_matchup_aggregates_v1')) ?? []) as MatchupAggregateRow[];
  },

  async getYear(userId, year) {
    // Local midnight, so a game played late on December 31 stays in its own year.
    const from = new Date(year, 0, 1).toISOString();
    const to = new Date(year + 1, 0, 1).toISOString();
    const [logs, events, rounds] = await Promise.all([
      allRows<WrappedLog>((a, b) => supabase.from('logs').select('created_at,archetype,opp_archetype,result,turn_order,format').eq('user', userId).gte('created_at', from).lt('created_at', to).order('id').range(a, b)),
      allRows<Omit<Tournament, 'deck'>>((a, b) => supabase.from('tournaments').select(TOURNAMENT_COLUMNS).eq('user', userId).gte('date_from', `${year}-01-01`).lt('date_from', `${year + 1}-01-01`).order('id').range(a, b)),
      allRows<Round>((a, b) => supabase.from('tournament rounds').select(ROUND_COLUMNS).eq('user', userId).order('id').range(a, b)),
    ]);
    const ids = new Set(events.map((e) => e.id));
    return {
      logs,
      tournaments: await withDecks('ptcg', events),
      rounds: collapseExactDuplicateRounds(rounds.filter((r) => ids.has(r.tournament))).map((r) => ({ ...r, result: r.result ?? [] })),
    };
  },

  async deleteLog(id) {
    check(await supabase.from('logs').delete().eq('id', id));
  },

  async deleteTournament(id, game) {
    const t = tables[game];
    check(await supabase.from(t.rounds).delete().eq('tournament', id));
    check(await supabase.from(t.tournaments).delete().eq('id', id));
  },

  async deleteRound(tournamentId, roundId, game) {
    const ids = await roundAndCopyIds(game, tournamentId, roundId);
    check(await supabase.from(tables[game].rounds).delete().in('id', ids).eq('tournament', tournamentId));
  },

  async deleteAccount() {
    // The website route reads the Supabase session from @supabase/ssr cookies, so send this
    // session in the same cookie format (base64url, chunked at 3180) instead of changing the route.
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error(t('mobile.auth.signedOut', 'You are signed out.'));
    const ref = new URL(env.supabaseUrl).hostname.split('.')[0];
    const key = 'sb-' + ref + '-auth-token';
    const value = 'base64-' + base64url(JSON.stringify(data.session));
    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += 3180) chunks.push(value.slice(i, i + 3180));
    const cookie = chunks.length === 1 ? key + '=' + chunks[0] : chunks.map((c, i) => key + '.' + i + '=' + c).join('; ');
    const res = await fetch(env.webUrl.replace(/\/$/, '') + '/api/account/delete', { method: 'POST', headers: { Cookie: cookie, Authorization: 'Bearer ' + data.session.access_token } });
    const body = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
    if (!res.ok || !body?.success) throw new Error(body?.error ?? t('mobile.profile.deleteFailedStatus', 'Account deletion failed ({status}).', { status: res.status }));
    await supabase.auth.signOut().catch(() => undefined);
  },
};

function base64url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
