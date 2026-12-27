import { aggregateMatchupRows, currentLogFormat, getRecord, matchupRowsFromHistory } from '@training-court/core';

import { DEMO_LOG } from './demo-log';
import { demoYear } from './demo-year';
import type { DataSource, Game, LogListItem, LogRow, Round, Tournament } from './types';

/**
 * In-memory sample data for dev builds ("Explore demo" on the sign-in screen), screenshots,
 * and design work. Never used for signed-in users.
 */
export const DEMO_USER_ID = 'demo-user';

const ago = (days: number, hours = 0) => new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();
const day = (days: number) => ago(days).slice(0, 10);

const DEMO_FORMAT = 'SVI-MEG';

const logSeed: [string, string, 'W' | 'L' | 'T', '1' | '2', number, number][] = [
  ['dragapult', 'gardevoir', 'W', '1', 0, 1],
  ['dragapult', 'raging-bolt,ogerpon', 'L', '2', 0, 2],
  ['dragapult', 'charizard,pidgeot', 'W', '2', 0, 4],
  ['dragapult', 'gholdengo', 'W', '1', 1, 3],
  ['dragapult', 'dragapult', 'L', '1', 1, 5],
  ['gardevoir', 'grimmsnarl,froslass', 'W', '2', 3, 2],
  ['gardevoir', 'terapagos,dusknoir', 'L', '1', 3, 6],
  ['gardevoir', 'iron-hands', 'W', '2', 9, 1],
];

let logs: LogRow[] = logSeed.map(([archetype, opp, result, turn, d, h], i) => ({
  id: `demo-log-${i + 1}`,
  created_at: ago(d, h),
  user: DEMO_USER_ID,
  archetype,
  opp_archetype: opp,
  result,
  turn_order: turn,
  format: DEMO_FORMAT,
  decklist_id: null,
  notes: i === 0 ? 'Opp benched Fezandipiti early. Save Counter Catcher for the Pecharunt turn.' : null,
  log: DEMO_LOG,
}));

const tournaments: Record<Game, Tournament[]> = {
  ptcg: [
    { id: 'demo-t-1', created_at: ago(2), user: DEMO_USER_ID, name: 'Las Vegas Regionals', date_from: day(3), date_to: day(2), category: 'regional', placement: 't32', format: DEMO_FORMAT, notes: 'Day 2 was all Gardevoir. Practice the mirror and tech a second Budew.', deck: 'dragapult' },
    { id: 'demo-t-2', created_at: ago(20), user: DEMO_USER_ID, name: 'League Cup – Card Shop', date_from: day(20), date_to: day(20), category: 'cup', placement: 't4', format: DEMO_FORMAT, notes: null, deck: 'gardevoir' },
    { id: 'demo-t-3', created_at: ago(45), user: DEMO_USER_ID, name: 'Portland Regionals', date_from: day(46), date_to: day(45), category: 'regional', placement: null, format: DEMO_FORMAT, notes: null, deck: 'charizard,pidgeot' },
  ],
};

const oppDecks = ['gardevoir', 'raging-bolt,ogerpon', 'charizard,pidgeot', 'gholdengo', 'dragapult', 'grimmsnarl,froslass', 'terapagos,dusknoir', 'joltik,pikachu', 'iron-hands'];
const roundResults: string[][] = [['W', 'W'], ['W', 'L', 'W'], ['L', 'L'], ['W', 'L', 'W'], ['W', 'W'], ['L', 'W', 'T'], ['W', 'L', 'W'], ['W', 'W'], ['L', 'W', 'L']];

// Keep a long, two-day event in the demo for testing full-height screenshot exports.
const portlandResults = [...roundResults, ['W', 'W'], ['L', 'W', 'W'], ['L', 'L'], ['W', 'L', 'W'], ['W', 'W'], ['T']];

let rounds: Round[] = tournaments.ptcg.flatMap((t, ti) => {
  const results = t.id === 'demo-t-3' ? portlandResults : roundResults.slice(0, ti === 0 ? 9 : 5);
  return results.map((result, i) => ({
    id: `${t.id}-r${i + 1}`,
    created_at: t.created_at,
    tournament: t.id,
    round_num: i + 1,
    result,
    deck: oppDecks[(i + ti) % oppDecks.length],
    turn_orders: result.map((_, g) => ((g + i) % 2 === 0 ? '1' : '2')),
    match_end_reason: null,
  }));
});

const wait = <T,>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 250));

let demoName: string | null = 'Cynthia';
let demoAvatar = 'cynthia.png';

export const demoSource: DataSource = {
  listLogs: () => wait(logs.map(({ log: _log, ...rest }): LogListItem => rest)),
  listLogsPage: (_userId, before) => wait({ logs: logs.filter((l) => !before || l.created_at < before).map(({ log: _log, ...rest }): LogListItem => rest), next: null }),
  getLog: (id) => wait(logs.find((l) => l.id === id) ?? null),
  getUserData: () => wait({ id: DEMO_USER_ID, live_screen_name: 'Bassoonboy135', avatar: demoAvatar }),
  async saveAvatar(_userId, avatar) {
    demoAvatar = avatar;
    await wait(null);
  },
  getName: () => wait(demoName),
  async saveName(_userId, name) {
    demoName = name || null;
    await wait(null);
  },
  async importLog(userId, input) {
    const row: LogRow = {
      // Unique per import: the persisted query cache outlives the in-memory demo data, so a reused id
      // could resolve to a stale cached "not found" from an earlier session.
      id: `demo-log-${logs.length + 1}-${Date.now().toString(36)}`,
      created_at: new Date().toISOString(),
      user: userId,
      archetype: input.archetype,
      opp_archetype: input.oppArchetype,
      result: input.result,
      turn_order: input.turnOrder,
      format: input.format || currentLogFormat,
      decklist_id: null,
      notes: null,
      log: input.log,
    };
    logs = [row, ...logs];
    return wait({ id: row.id, usernameSaved: true });
  },
  listTournaments: (_userId, game) =>
    wait(
      tournaments[game].map((t) => {
        const list = rounds.filter((r) => r.tournament === t.id);
        return { ...t, record: getRecord(list), roundCount: list.length };
      }),
    ),
  getTournament: (id, game) => {
    const tournament = tournaments[game].find((t) => t.id === id);
    return wait(tournament ? { tournament, rounds: rounds.filter((r) => r.tournament === id) } : null);
  },
  async saveTournament(userId, game, input) {
    const list = tournaments[game];
    const existing = input.id ? list.find((t) => t.id === input.id) : undefined;
    const details = {
      name: input.name.trim(),
      date_from: input.dateFrom.toISOString().slice(0, 10),
      date_to: input.dateTo.toISOString().slice(0, 10),
      category: input.category,
      placement: input.placement,
      format: input.format,
    };
    if (existing) {
      // Replace, don't mutate: React Query keeps the previous objects, and mutating them in place
      // makes the refetch look unchanged (stale record / header after an edit).
      tournaments[game] = list.map((t) => (t.id === existing.id ? { ...t, ...details, ...(input.deck !== undefined ? { deck: input.deck } : {}) } : t));
      return wait({ id: existing.id });
    }
    const id = 'demo-' + game + '-' + Date.now();
    list.unshift({ id, created_at: new Date().toISOString(), user: userId, notes: null, deck: input.deck ?? null, ...details });
    return wait({ id });
  },
  async saveRound(_userId, _game, tournamentId, input) {
    const details = { result: input.result, deck: input.deck, match_end_reason: input.matchEndReason, turn_orders: input.turnOrders };
    const existing = input.id ? rounds.find((r) => r.id === input.id) : undefined;
    if (existing) rounds = rounds.map((r) => (r.id === existing.id ? { ...r, ...details } : r));
    else rounds.push({ id: input.newId ?? 'r-' + Date.now(), created_at: new Date().toISOString(), tournament: tournamentId, round_num: input.roundNum, ...details });
    await wait(null);
  },
  async updateLogDecks(id, archetype, oppArchetype) {
    logs = logs.map((l) => (l.id === id ? { ...l, archetype, opp_archetype: oppArchetype } : l));
    await wait(null);
  },
  async updateLogNotes(id, notes) {
    logs = logs.map((l) => (l.id === id ? { ...l, notes } : l));
    await wait(null);
  },
  async updateTournamentNotes(id, game, notes) {
    tournaments[game] = tournaments[game].map((t) => (t.id === id ? { ...t, notes } : t));
    await wait(null);
  },
  getMatchups: () => wait(aggregateMatchupRows(matchupRowsFromHistory(logs, tournaments.ptcg, rounds))),
  getYear: (_userId, year) => wait(demoYear(year)),
  async deleteLog(id) {
    logs = logs.filter((l) => l.id !== id);
    await wait(null);
  },
  async deleteTournament(id, game) {
    rounds = rounds.filter((r) => r.tournament !== id);
    tournaments[game] = tournaments[game].filter((t) => t.id !== id);
    await wait(null);
  },
  async deleteRound(_tournamentId, roundId) {
    rounds = rounds.filter((r) => r.id !== roundId);
    await wait(null);
  },
  async deleteAccount() {
    await wait(null);
  },
};
