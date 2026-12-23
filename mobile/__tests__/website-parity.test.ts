/**
 * The website's own modules re-export packages/core (see lib/*.ts and components/** shims and the
 * web suite's __tests__/core/core-shims.test.ts). These checks pin the behaviour both apps share,
 * using the website's battle-log fixtures, so a drift on either side fails CI.
 */
import { convertGameResultsToRoundResult, getBattleLogMetadataFromLog, getRecord, parseBattleLog, samePtcglUsername } from '@training-court/core';
import fs from 'fs';
import path from 'path';

import { toUtcNoon } from '@/data/supabase-source';
import { nextRoundNumber, placementLabel, TOURNAMENT_CATEGORIES, TOURNAMENT_PLACEMENTS } from '@/features/tournaments/labels';

const fixtures = path.resolve(__dirname, '../../__tests__/battle-logs/fixtures');

describe('record math (website tournaments.utils)', () => {
  test.each([
    [['W'], 'W'],
    [['L'], 'L'],
    [['T'], 'T'],
    [['W', 'W'], 'W'],
    [['L', 'L'], 'L'],
    [['W', 'L'], 'T'],
    [['W', 'L', 'W'], 'W'],
    [['L', 'W', 'L'], 'L'],
    [['W', 'L', 'T'], 'T'],
    [[], 'T'],
  ])('%j -> %s', (games, expected) => expect(convertGameResultsToRoundResult(games)).toBe(expected));

  test('record string drops ties only when there are none', () => {
    expect(getRecord([])).toBe('0-0');
    expect(getRecord([{ result: ['W', 'W'] }, { result: ['L'] }])).toBe('1-1');
    expect(getRecord([{ result: ['W'] }, { result: ['T'] }])).toBe('1-0-1');
  });

  test('next round number is one past the highest (website TournamentContainerClient)', () => {
    expect(nextRoundNumber([])).toBe(1);
    expect(nextRoundNumber([{ round_num: 1 }, { round_num: 3 }])).toBe(4);
  });
});

describe('stored values', () => {
  test('dates are the picked calendar day at 12:00 UTC (website TournamentCreate toUtcNoon)', () => {
    expect(toUtcNoon(new Date(2026, 2, 14, 23, 59))).toBe('2026-03-14T12:00:00.000Z');
    expect(toUtcNoon(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01T12:00:00.000Z');
  });

  test('categories and placements are the website enum values', () => {
    const web = (file: string) => fs.readFileSync(path.resolve(__dirname, '../../components/tournaments', file), 'utf8');
    for (const c of TOURNAMENT_CATEGORIES) expect(web('Category/tournament-category.types.ts')).toContain("'" + c + "'");
    for (const p of TOURNAMENT_PLACEMENTS) expect(web('Placement/tournament-placement.types.ts')).toContain("'" + p + "'");
    expect(placementLabel('t32')).toBe('Top 32');
  });

  test('PTCGL usernames match case-insensitively like the website', () => {
    expect(samePtcglUsername('Bassoonboy135', 'bassoonboy135')).toBe(true);
    expect(samePtcglUsername('Bassoonboy135', 'someone')).toBe(false);
  });
});

describe('website battle-log fixtures parse in the app', () => {
  // dragapult-phantom-dive-continuation.txt is a partial excerpt (no game end), so it has no result.
  const files = fs.existsSync(fixtures) ? fs.readdirSync(fixtures).filter((f) => f.endsWith('.txt') && !f.includes('continuation')) : [];
  test('fixtures exist', () => expect(files.length).toBeGreaterThan(0));
  test.each(files)('%s: two players, a result and turn order for each side', (file) => {
    const log = parseBattleLog(fs.readFileSync(path.join(fixtures, file), 'utf8'), '', '', '', '', null);
    expect(log.players).toHaveLength(2);
    const [a, b] = log.players.map((p) => getBattleLogMetadataFromLog(log, p.name));
    expect([a.result, b.result].sort()).toEqual(['L', 'W']);
    expect([a.turn_order, b.turn_order].sort()).toEqual(['1', '2']);
  });
});
