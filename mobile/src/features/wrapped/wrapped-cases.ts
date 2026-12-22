/** Made-up players at the edges of what TC Wrapped has to draw. Only loaded by the dev export run (wrapped-qa.tsx). */
import { buildWrapped, type Wrapped, type WrappedLog, type WrappedRound, type WrappedTournament } from '@training-court/core';

import { demoYear } from '@/data/demo-year';

const YEAR = 2026;
const END = new Date(YEAR, 11, 31, 23);

const logs = (deck: string | null, opp: string | null, results: string, month = 3, day = 12): WrappedLog[] =>
  [...results].map((result, i) => ({ archetype: deck, opp_archetype: opp, result, turn_order: null, created_at: new Date(YEAR, month, day, 12, i % 60).toISOString(), format: null }));

let id = 0;
type Event = { name?: string; category?: string | null; placement?: string | null; deck?: string | null; date?: string; rounds?: [opp: string | null, result: string][] };
const events = (list: Event[]): [WrappedTournament[], WrappedRound[]] => {
  const rows = list.map((e) => ({ e, id: `case-${id++}` }));
  return [
    rows.map(({ e, id: key }) => ({ id: key, name: e.name ?? 'League Cup', date_from: `${YEAR}-${e.date ?? '05-09'}`, date_to: `${YEAR}-${e.date ?? '05-09'}`, category: e.category === undefined ? 'cup' : e.category, placement: e.placement ?? null, format: null, deck: e.deck === undefined ? 'dragapult' : e.deck })),
    rows.flatMap(({ e, id: key }) => (e.rounds ?? [['gardevoir', 'WW'], ['gholdengo', 'WLW'], ['iron-hands', 'LL']]).map(([deck, result]) => ({ tournament: key, deck, result: [...result], turn_orders: null, match_end_reason: null }))),
  ];
};
const build = (l: WrappedLog[], e: Event[] = []): Wrapped => buildWrapped(YEAR, l, ...events(e), END);

const LONG = ['raging-bolt,ogerpon', 'grimmsnarl,froslass', 'terapagos,dusknoir', 'charizard,pidgeot', 'joltik,pikachu'];
const MANY = ['dragapult', 'gardevoir', 'gholdengo', 'iron-hands', 'charizard', 'pidgeot', 'raging-bolt', 'terapagos', 'dusknoir', 'froslass', 'grimmsnarl', 'pikachu', 'joltik', 'ogerpon', 'miraidon', 'lugia', 'snorlax', 'palkia', 'giratina', 'mew'];
const CATEGORIES = ['local', 'online', 'challenge', 'cup', 'regional', 'international', 'world'];
const times = (n: number, s: string) => s.repeat(n);

export const WRAPPED_CASES: Record<string, { name: string | null; data: () => Wrapped }> = {
  'full-year': { name: 'Bassoonboy135', data: () => { const y = demoYear(YEAR); return buildWrapped(YEAR, y.logs, y.tournaments, y.rounds, END); } },
  'one-win': { name: 'Ash', data: () => build(logs('dragapult', 'gardevoir', 'W')) },
  'one-loss-january': { name: null, data: () => build(logs('raging-bolt,ogerpon', 'gardevoir', 'L', 0, 1)) },
  'one-tie-december': { name: null, data: () => build(logs('gardevoir', 'gardevoir', 'T', 11, 20)) },
  'no-decks-set': { name: 'Misty', data: () => build(logs(null, null, 'WWLWLLW'), [{ deck: null, category: null, rounds: [[null, 'WW'], [null, 'LL']] }]) },
  'unknown-decks': { name: 'Brock', data: () => build([...logs('some-homebrew-deck', 'another-rogue-deck', 'WWLWLLWW'), ...logs('totally-made-up,not-a-pokemon', 'dragapult', 'LLLLWL')]) },
  'one-event-one-round': { name: 'Red', data: () => build([], [{ category: 'local', name: 'Locals', rounds: [['gardevoir', 'WW']] }]) },
  'one-event-one-win': { name: 'Blue', data: () => build([], [{ placement: 'champion', name: 'League Challenge', category: 'challenge' }]) },
  'event-zero-rounds-plus-logs': { name: null, data: () => build(logs('gholdengo', 'dragapult', 'WLWLWWLW'), [{ rounds: [], placement: 'champion' }]) },
  'tournaments-only': { name: 'Cynthia', data: () => { const y = demoYear(YEAR); return buildWrapped(YEAR, [], y.tournaments, y.rounds, END); } },
  'logs-only': { name: 'N', data: () => { const y = demoYear(YEAR); return buildWrapped(YEAR, y.logs, [], [], END); } },
  'all-losses': { name: 'Magikarp', data: () => build([...logs('snorlax', 'gardevoir', times(6, 'L')), ...logs('snorlax', 'gholdengo', times(6, 'L'), 4)], [{ placement: 'dropped', rounds: [['gardevoir', 'LL'], ['gholdengo', 'LL']] }]) },
  'all-wins': { name: 'Champion', data: () => build([...logs('mew', 'gardevoir', times(9, 'W')), ...logs('dragapult', 'gholdengo', times(9, 'W'), 4)], Array.from({ length: 6 }, (_, i) => ({ placement: 'champion', date: `0${i + 1}-10`, rounds: [['gardevoir', 'WW'], ['gholdengo', 'WW']] as [string, string][] }))) },
  'all-ties': { name: 'Switzerland', data: () => build(logs('gardevoir', 'dragapult', times(8, 'T')), [{ placement: 't64', category: 'regional', rounds: [['dragapult', 'WLT'], ['dragapult', 'T']] }]) },
  'long-names': {
    name: 'WWWWWWWWWWWWWWWWWWWW',
    data: () => build(
      [...LONG.flatMap((d, i) => logs(d, 'grimmsnarl,froslass', times(14 - i, 'WWL'), i)), ...LONG.flatMap((d) => logs(d, 'raging-bolt,ogerpon', times(6, 'LLW'), 8))],
      Array.from({ length: 6 }, (_, i) => ({ name: 'Pokémon TCG North America International Championships 2026, Columbus', category: 'international', placement: ['t1024', 't512', 't256', 'finalist', 'champion', 't128'][i], deck: LONG[i % 5], date: `0${i + 1}-14`, rounds: times(15, 'x').split('').map(() => ['grimmsnarl,froslass', 'WLW']) as [string, string][] })),
    ),
  },
  'huge-numbers': {
    name: 'NoSleepTillWorlds',
    data: () => build(
      MANY.flatMap((d, i) => logs(d, MANY[(i + 3) % MANY.length], times(260 - i * 10, 'WLWWLT'), i % 12, 1 + (i % 27))),
      Array.from({ length: 240 }, (_, i) => ({ category: CATEGORIES[i % 7], placement: ['champion', 't4', 't8', 't16', null][i % 5], deck: MANY[i % 20], date: `${String((i % 12) + 1).padStart(2, '0')}-15`, rounds: times(20, 'x').split('').map((_, k) => [MANY[(i + k) % 20], k % 3 ? 'WLW' : 'LWL']) as [string, string][] })),
    ),
  },
  ...Object.fromEntries([2, 3, 4, 5, 8, 9].map((count) => [`decks-${count}`, { name: 'May', data: () => build(MANY.slice(0, count).flatMap((d, i) => logs(d, MANY[i + 4], 'WWLWL', i))) }])),
  'close-matchups': { name: 'Dawn', data: () => build([...logs('gardevoir', 'dragapult', 'WWWWWLLLL'), ...logs('gardevoir', 'gholdengo', 'WWWWLLL')]) },
  'long-matchups': { name: 'Iris', data: () => build([...logs('mew', 'grimmsnarl,froslass', times(8, 'W')), ...logs('mew', 'raging-bolt,ogerpon', times(8, 'L'))]) },
  'low-finishes': { name: 'Hop', data: () => build([], [{ placement: 't1024', category: 'regional', name: 'Seattle Regionals' }, { placement: 't512', category: 'regional', name: 'Toronto Regionals', deck: null }]) },
  'every-category': { name: 'Leon', data: () => build([], CATEGORIES.map((category, i) => ({ category, placement: i % 2 ? 't8' : 'champion', deck: MANY[i] }))) },
};
