import { getRecord } from '@training-court/core';

import { DEMO_LOG } from './demo-log';
import type { DataSource, Game, LogListItem, LogRow, PocketGame, Round, Tournament } from './types';

/**
 * In-memory sample data for dev builds ("Explore demo" on the sign-in screen), screenshots,
 * and design work. Never used for signed-in users.
 */
export const DEMO_USER_ID = 'demo-user';

const ago = (days: number, hours = 0) => new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();
const day = (days: number) => ago(days).slice(0, 10);

const logSeed: [string, string, 'W' | 'L' | 'T', '1' | '2', number, number][] = [
  ['dragapult', 'gardevoir', 'W', '1', 0, 1],
  ['dragapult', 'raging-bolt,ogerpon', 'L', '2', 0, 2],
  ['dragapult', 'charizard,pidgeot', 'W', '2', 0, 4],
  ['dragapult', 'gholdengo', 'W', '1', 1, 3],
  ['dragapult', 'dragapult', 'L', '1', 1, 5],
  ['gardevoir', 'lugia,archeops', 'W', '2', 3, 2],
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
  format: 'SVI-MEG',
  decklist_id: null,
  notes: null,
  log: DEMO_LOG,
}));

const tournaments: Record<Game, Tournament[]> = {
  ptcg: [
    { id: 'demo-t-1', created_at: ago(2), user: DEMO_USER_ID, name: 'Las Vegas Regionals', date_from: day(3), date_to: day(2), category: 'regional', placement: 't32', format: 'SVI-MEG', notes: null, deck: 'dragapult' },
    { id: 'demo-t-2', created_at: ago(20), user: DEMO_USER_ID, name: 'League Cup – Card Shop', date_from: day(20), date_to: day(20), category: 'cup', placement: 't4', format: 'SVI-MEG', notes: null, deck: 'gardevoir' },
    { id: 'demo-t-3', created_at: ago(45), user: DEMO_USER_ID, name: 'Portland Regionals', date_from: day(46), date_to: day(45), category: 'regional', placement: null, format: 'SVI-DRI', notes: null, deck: 'charizard,pidgeot' },
  ],
  pocket: [
    { id: 'demo-p-1', created_at: ago(5), user: DEMO_USER_ID, name: 'Pocket Weekly #12', date_from: day(5), date_to: day(5), category: 'online', placement: 't4', format: 'B1', notes: null, deck: 'darkrai,giratina' },
  ],
};

const oppDecks = ['gardevoir', 'raging-bolt,ogerpon', 'charizard,pidgeot', 'gholdengo', 'dragapult', 'lugia,archeops', 'terapagos,dusknoir', 'joltik,pikachu', 'iron-hands'];
const roundResults: string[][] = [['W', 'W'], ['W', 'L', 'W'], ['L', 'L'], ['W', 'L', 'W'], ['W', 'W'], ['L', 'W', 'T'], ['W', 'L', 'W'], ['W', 'W'], ['L', 'W', 'L']];

const rounds: Round[] = [...tournaments.ptcg, ...tournaments.pocket].flatMap((t, ti) =>
  roundResults.slice(0, ti === 0 ? 9 : 5).map((result, i) => ({
    id: `${t.id}-r${i + 1}`,
    created_at: t.created_at,
    tournament: t.id,
    round_num: i + 1,
    result,
    deck: ti === 3 ? ['mewtwo', 'pikachu', 'charizard', 'celebi', 'gyarados'][i] : oppDecks[(i + ti) % oppDecks.length],
    turn_orders: result.map((_, g) => ((g + i) % 2 === 0 ? '1' : '2')),
    match_end_reason: null,
  })),
);

const pocketGames: PocketGame[] = [
  ['darkrai,giratina', 'pikachu', 'W', 0],
  ['darkrai,giratina', 'mewtwo', 'W', 0],
  ['darkrai,giratina', 'charizard', 'L', 1],
  ['celebi', 'pikachu', 'W', 2],
  ['celebi', 'gyarados', 'L', 4],
].map(([deck, opp, result, d], i) => ({ id: i + 1, created_at: ago(d as number, i), deck: deck as string, opp_deck: opp as string, result: result as string }));

const wait = <T,>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 250));

export const demoSource: DataSource = {
  listLogs: () => wait(logs.map(({ log: _log, ...rest }): LogListItem => rest)),
  getLog: (id) => wait(logs.find((l) => l.id === id) ?? null),
  getUserData: () => wait({ id: DEMO_USER_ID, live_screen_name: 'Bassoonboy135' }),
  async importLog(userId, input) {
    const row: LogRow = {
      id: `demo-log-${logs.length + 1}`,
      created_at: new Date().toISOString(),
      user: userId,
      archetype: input.archetype,
      opp_archetype: input.oppArchetype,
      result: input.result,
      turn_order: input.turnOrder,
      format: input.format || 'Standard',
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
  listPocketGames: () => wait(pocketGames),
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
      Object.assign(existing, details, input.deck !== undefined ? { deck: input.deck } : {});
      return wait({ id: existing.id });
    }
    const id = 'demo-' + game + '-' + Date.now();
    list.unshift({ id, created_at: new Date().toISOString(), user: userId, notes: null, deck: input.deck ?? null, ...details });
    return wait({ id });
  },
  async saveRound(_userId, _game, tournamentId, input) {
    const details = { result: input.result, deck: input.deck, match_end_reason: input.matchEndReason, turn_orders: input.turnOrders };
    const existing = input.id ? rounds.find((r) => r.id === input.id) : undefined;
    if (existing) Object.assign(existing, details);
    else rounds.push({ id: input.newId ?? 'r-' + Date.now(), created_at: new Date().toISOString(), tournament: tournamentId, round_num: input.roundNum, ...details });
    await wait(null);
  },
};
