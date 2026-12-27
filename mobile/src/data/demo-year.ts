import type { YearHistory } from './types';

/** A made-up year for the demo's TC Wrapped (dev builds and screenshots only). Same numbers on every run. */
const DECKS: [deck: string, logs: number, skill: number][] = [
  ['dragapult', 128, 0.61],
  ['gardevoir', 74, 0.56],
  ['charizard,pidgeot', 41, 0.52],
  ['raging-bolt,ogerpon', 29, 0.47],
  ['gholdengo', 21, 0.58],
  ['grimmsnarl,froslass', 13, 0.42],
  ['joltik,pikachu', 6, 0.5],
];
const OPPONENTS: [deck: string, edge: number][] = [
  ['gardevoir', 0.12], ['dragapult', 0], ['gholdengo', -0.2], ['charizard,pidgeot', 0.05], ['raging-bolt,ogerpon', 0.02],
  ['grimmsnarl,froslass', -0.05], ['terapagos,dusknoir', 0.08], ['joltik,pikachu', 0.04], ['iron-hands', 0.06],
];
const EVENTS: [name: string, date: string, category: string, placement: string | null, deck: string, rounds: number][] = [
  ['League Challenge', '01-17', 'challenge', 't8', 'charizard,pidgeot', 5],
  ['League Cup', '02-07', 'cup', 't4', 'charizard,pidgeot', 6],
  ['Friday Locals', '02-20', 'local', 'champion', 'gardevoir', 4],
  ['Seattle Regionals', '03-07', 'regional', 't256', 'gardevoir', 9],
  ['League Challenge', '03-21', 'challenge', 'finalist', 'gardevoir', 5],
  ['League Cup', '04-11', 'cup', 'champion', 'dragapult', 6],
  ['Los Angeles Regionals', '05-09', 'regional', 't64', 'dragapult', 13],
  ['North America Internationals', '06-19', 'international', 't512', 'dragapult', 9],
  ['Friday Locals', '07-24', 'local', 't4', 'raging-bolt,ogerpon', 4],
  ['League Challenge', '08-15', 'challenge', 'champion', 'dragapult', 5],
  ['League Cup', '09-12', 'cup', 't8', 'gholdengo', 6],
  ['Portland Regionals', '10-24', 'regional', 't128', 'dragapult', 9],
  ['League Cup', '11-14', 'cup', 't4', 'gardevoir', 6],
  ['Las Vegas Regionals', '12-05', 'regional', 't32', 'dragapult', 14],
];
/** How busy each month is, January first. */
const MONTHS = [4, 6, 9, 7, 11, 8, 3, 6, 9, 13, 10, 7];

export function demoYear(year: number): YearHistory {
  let seed = 11;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const day = (month: number, date: number, hour: number, minute: number) => new Date(year, month, date, hour, minute).toISOString();
  const calendar = MONTHS.flatMap((n, m) => Array<number>(n).fill(m));

  const logs = DECKS.flatMap(([deck, count, skill]) =>
    Array.from({ length: count }, () => {
      const [opp, edge] = pick(OPPONENTS);
      const turn = rand() < 0.5 ? '1' : '2';
      // One long testing night in October.
      const testing = deck === 'dragapult' && rand() < 0.13;
      return {
        archetype: deck,
        opp_archetype: opp,
        result: rand() < skill + edge + (turn === '1' ? 0.03 : -0.03) ? 'W' : 'L',
        turn_order: turn,
        created_at: testing ? day(9, 17, 17 + Math.floor(rand() * 6), Math.floor(rand() * 60)) : day(pick(calendar), 1 + Math.floor(rand() * 20), 10 + Math.floor(rand() * 12), Math.floor(rand() * 60)),
        format: null,
      };
    }),
  );

  const tournaments = EVENTS.map(([name, date, category, placement, deck], i) => ({
    id: `demo-year-${i}`, name, date_from: `${year}-${date}`, date_to: `${year}-${date}`, category, placement, format: null, deck,
  }));
  const rounds = EVENTS.flatMap(([, , , , , count], i) =>
    Array.from({ length: count }, () => {
      const [opp, edge] = pick(OPPONENTS);
      const x = rand() - edge / 2;
      const result = x < 0.42 ? ['W', 'W'] : x < 0.66 ? ['W', 'L', 'W'] : x < 0.76 ? ['L', 'W', 'T'] : x < 0.88 ? ['L', 'L'] : ['L', 'W', 'L'];
      return { tournament: `demo-year-${i}`, deck: opp, result, turn_orders: result.map(() => (rand() < 0.5 ? '1' : '2')), match_end_reason: null };
    }),
  );
  return { logs, tournaments, rounds };
}
