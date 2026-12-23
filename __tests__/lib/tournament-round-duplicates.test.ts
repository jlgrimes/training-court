/**
 * Exact duplicate rounds are hidden, real same-number rounds are not (feedback 906-1044).
 * Same cases as mobile/__tests__/round-duplicates.test.ts (packages/core).
 */
import { collapseExactDuplicateRounds, exactRoundCopyIds } from '../../lib/tournament-round-duplicates';
import { getRecord, getTournamentRoundsFromUserRounds } from '../../components/tournaments/utils/tournaments.utils';

// A real tournament from production (ids and times anonymized): rounds 1, 2 and 4 were saved a
// second time about 4.5 minutes later, round 3 was saved again with a more specific opponent deck,
// round 5 is a bye.
const T = 't-1';
const at = (seconds: number) => new Date(Date.UTC(2026, 10, 14, 15, 0, seconds)).toISOString();
const row = (id: string, round_num: number, result: string[], deck: string | null, turn_orders: string[] | null, seconds: number, match_end_reason: string | null = null) =>
  ({ id, created_at: at(seconds), user: 'u-1', tournament: T, round_num, result, deck, turn_orders, match_end_reason });
const prodPattern = [
  row('r1', 1, ['W', 'W'], 'zoroark', ['2', '2'], 0),
  row('r1-copy', 1, ['W', 'W'], 'zoroark', ['2', '2'], 273),
  row('r2', 2, ['L', 'W', 'W'], 'lopunny-mega,dudunsparce', ['2', '1', '2'], 74),
  row('r2-copy', 2, ['L', 'W', 'W'], 'lopunny-mega,dudunsparce', ['2', '1', '2'], 345),
  row('r3', 3, ['L', 'W', 'W'], 'raging-bolt,ogerpon', ['2', '1', '2'], 163),
  row('r3-other-deck', 3, ['L', 'W', 'W'], 'raging-bolt,ogerpon-wellspring', ['2', '1', '2'], 370),
  row('r4', 4, ['L', 'W', 'L'], 'slowbro,kangaskhan-mega', ['2', '1', '2'], 223),
  row('r4-copy', 4, ['L', 'W', 'L'], 'slowbro,kangaskhan-mega', ['2', '1', '2'], 392),
  row('r5', 5, [], null, [], 468, 'Bye'),
];

describe('collapseExactDuplicateRounds', () => {
  it('hides the exact copies of a real duplicated tournament and keeps the same-number round with a different deck', () => {
    expect(collapseExactDuplicateRounds(prodPattern).map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r3-other-deck', 'r4', 'r5']);
    expect(getRecord(prodPattern)).toBe('6-2-1');
    expect(getRecord(collapseExactDuplicateRounds(prodPattern))).toBe('4-1-1');
  });

  it('keeps the first saved copy wherever it sits in the list', () => {
    const reversed = [...prodPattern].reverse();
    expect(collapseExactDuplicateRounds(reversed).map((r) => r.id)).toEqual(['r5', 'r4', 'r3-other-deck', 'r3', 'r2', 'r1']);
  });

  it('breaks same-millisecond ties by microseconds, then by id (the cleanup migration order)', () => {
    const a = { ...prodPattern[0], id: 'b', created_at: '2026-11-14T15:00:00.123457+00:00' };
    const b = { ...prodPattern[0], id: 'a', created_at: '2026-11-14T15:00:00.123456+00:00' };
    expect(collapseExactDuplicateRounds([a, b]).map((r) => r.id)).toEqual(['a']);
    expect(collapseExactDuplicateRounds([{ ...a, created_at: b.created_at }, b]).map((r) => r.id)).toEqual(['a']);
  });

  it('treats any difference in games, turn order, end reason, deck, number or tournament as a separate round', () => {
    const base = prodPattern[0];
    const variants = [
      { ...base, id: 'games', result: ['W', 'L', 'W'] },
      { ...base, id: 'turns', turn_orders: ['1', '2'] },
      { ...base, id: 'no-turns', turn_orders: null },
      { ...base, id: 'reason', match_end_reason: 'ID' },
      { ...base, id: 'deck', deck: null },
      { ...base, id: 'number', round_num: 9 },
      { ...base, id: 'tournament', tournament: 't-2' },
    ];
    expect(collapseExactDuplicateRounds([base, ...variants])).toHaveLength(8);
  });

  it('returns the same rounds when nothing is duplicated', () => {
    const clean = collapseExactDuplicateRounds(prodPattern);
    expect(collapseExactDuplicateRounds(clean)).toEqual(clean);
    expect(collapseExactDuplicateRounds([])).toEqual([]);
  });
});

describe('exactRoundCopyIds', () => {
  it('lists the round and its hidden copies, so an edit or delete covers them all', () => {
    expect(exactRoundCopyIds(prodPattern, 'r1')).toEqual(['r1', 'r1-copy']);
    expect(exactRoundCopyIds(prodPattern, 'r3')).toEqual(['r3']);
    expect(exactRoundCopyIds(prodPattern, 'r5')).toEqual(['r5']);
    expect(exactRoundCopyIds(prodPattern, 'gone')).toEqual(['gone']);
  });
});

describe('tournament list records', () => {
  it('count each duplicated round once', () => {
    const other = { ...prodPattern[0], id: 'x', tournament: 't-2' };
    const rounds = getTournamentRoundsFromUserRounds([...prodPattern, other], { id: T });
    expect(rounds.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r3-other-deck', 'r4', 'r5']);
    expect(getRecord(rounds)).toBe('4-1-1');
  });
});
