import { mergeAwards } from '../components/season-wallet/useCardSettings';
import { metricsFor, shown, seasonFor, switchPeriod, summarize, type SeasonEvent } from '../components/season-wallet/season';
import { fetchSeason, fetchSeasonLogs } from '../components/season-wallet/fetch-season';
import { createClient } from '../utils/supabase/client';

jest.mock('../utils/supabase/client', () => ({ createClient: jest.fn() }));

const event = (id: string, ...results: string[][]): SeasonEvent => ({
  id, name: id, date_from: '2026-09-01', rounds: results.map(result => ({ result })),
});

test('the Pokémon season includes the start and last day and stops at today', async () => {
  expect(await fetchSeason('me', 'pokemon-tcg', '2026-08-31', 2027)).toEqual([]);
  expect(createClient).not.toHaveBeenCalled();
  expect(seasonFor('pokemon-tcg', '2026-09-01')).toEqual({
    start: '2026-09-01', end: '2027-08-30', through: '2026-09-01',
  });
  expect(seasonFor('pokemon-tcg', '2027-08-30').through).toBe('2027-08-30');
  expect(seasonFor('pokemon-tcg', '2027-08-31').through).toBe('2027-08-30');
  expect(seasonFor('pokemon-pocket', '2027-01-01')).toEqual({
    start: '2027-01-01', end: '2027-12-31', through: '2027-01-01',
  });
});

test('only in-period events contribute prizes and CP, and each match counts once', () => {
  const events = [event('a', ['W', 'L', 'W'], ['T'], []), event('b', ['L']), event('c')];
  expect(summarize(events, { awards: {
    a: { points: 80, cents: 10010 }, b: { points: 30, cents: 20 }, old: { points: 500, cents: 9999 },
  } })).toEqual({ points: 110, prizes: '$100.30', record: '1-1-1', winRate: '33%', tournaments: 3 });
  expect(summarize([], {})).toEqual({ points: 0, prizes: '$0', record: '0-0', winRate: '—', tournaments: 0 });
});

test.each(['pokemon-tcg', 'pokemon-pocket'] as const)('pages %s independently of the Home preview', async game => {
  const query = {
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(), gte: jest.fn().mockReturnThis(), lte: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(), range: jest.fn().mockReturnThis(),
    returns: jest.fn().mockResolvedValueOnce({ data: Array(200).fill(event('a')) })
      .mockResolvedValueOnce({ data: [event('last')] }),
  };
  (createClient as jest.Mock).mockReturnValue(query);
  const events = await fetchSeason('me', game, '2026-12-19');
  expect(events).toHaveLength(201);
  expect(query.from).toHaveBeenCalledWith(game === 'pokemon-tcg' ? 'tournaments' : 'pocket_tournaments');
  expect(query.eq).toHaveBeenCalledWith('user', 'me');
  expect(query.eq).toHaveBeenCalledWith('rounds.user', 'me');
  expect(query.gte).toHaveBeenCalledWith('date_from', game === 'pokemon-tcg' ? '2026-09-01' : '2026-01-01');
  expect(query.lte).toHaveBeenCalledWith('date_from', '2026-12-19T23:59:59.999999Z');
  expect(query.range).toHaveBeenLastCalledWith(200, 399);
});

test('season presets roll forward, fixed years and custom dates stay pinned', () => {
  expect(seasonFor('pokemon-tcg', '2027-09-01').end).toBe('2028-08-30');
  expect(seasonFor('pokemon-tcg', '2027-09-01', 2026).start).toBe('2025-09-01');
  expect(seasonFor('pokemon-pocket', '2027-09-01', 2026).end).toBe('2026-12-31');
  expect(seasonFor('pokemon-tcg', '2026-10-10', { start: '2026-10-01', end: '2026-10-31' }))
    .toEqual({ start: '2026-10-01', end: '2026-10-31', through: '2026-10-10' });
});

test('game mode counts each result and changes win rate without changing event awards', () => {
  const data = [event('a', ['W','L','W'], ['T'], [])];
  expect(summarize(data, {}).record).toBe('1-0-1');
  expect(summarize(data, { individual: true, awards: { a: { points: 50 } } }))
    .toMatchObject({ record: '2-1-1', winRate: '50%', points: 50, tournaments: 1 });
});

test('CP is the default TCG stat and can be hidden independently of scoring', () => {
  expect(metricsFor('pokemon-tcg')[0]).toBe('cp');
  expect(shown('pokemon-tcg', {}, 'cp')).toBe(true);
  const settings = { visible: { cp: false }, awards: { a: { points: 30 } } };
  expect(shown('pokemon-tcg', settings, 'cp')).toBe(false);
  expect(summarize([event('a')], settings).points).toBe(30);
  expect(metricsFor('pokemon-pocket')).not.toContain('cp');
});

test('TPCi match points credit ties without changing CP or record', () => {
  const events = [event('a', ['W'], ['W'], ['L'], ['T'])];
  const settings = { useMatchPoints: true, awards: { a: { points: 80 } } };
  expect(summarize(events, {}).winRate).toBe('50%');
  expect(summarize(events, settings)).toMatchObject({ winRate: '58%', record: '2-1-1', points: 80 });
  expect(summarize(events, { ...settings, individual: true }).winRate).toBe('58%');
  expect(summarize(events, settings, 'en', 'pokemon-pocket').winRate).toBe('50%');
  expect(summarize([event('a', ['T'])], settings).winRate).toBe('33%');
  expect(summarize([], settings).winRate).toBe('—');
});

test.each([
  ['zero', '50%', '60%'], ['ignore', '67%', '75%'], ['third', '58%', '67%'], ['half', '63%', '70%'],
] as const)('tie rule %s overrides legacy scoring and preserves the record', (tieRule, winRate, gameRate) => {
  const events = [event('a', ['W', 'W'], ['W'], ['L'], ['T'])];
  const settings = { tieRule, useMatchPoints: true };
  expect(summarize(events, settings)).toMatchObject({ winRate, record: '2-1-1' });
  expect(summarize(events, { ...settings, individual: true })).toMatchObject({ winRate: gameRate, record: '3-1-1' });
});

test('ignoring ties leaves an all-tie record without a percentage', () => {
  expect(summarize([event('a', ['T'])], { tieRule: 'ignore' }))
    .toMatchObject({ winRate: '—', record: '0-0-1' });
});

test('tournament and card edits replace CP, preserving prizes and unrelated events', () => {
  const initial = { a: { points: 20, cents: 10000 }, b: { points: 15 } };
  const edited = mergeAwards(initial, { a: { points: '50' } });
  expect(edited.a).toEqual({ points: 50, cents: 10000 });
  expect(summarize([event('a'), event('b')], { awards: edited }).points).toBe(65);
  const clear = mergeAwards(edited, { a: { points: '' }, b: { points: '0' } });
  expect(clear.a.cents).toBe(10000);
  expect(clear.a.points).toBeUndefined();
  expect(clear.b.points).toBe(0);
  expect(mergeAwards(clear, { b: { points: '' } }).b).toBeUndefined();
  expect(initial.a.points).toBe(20);
});

test.each(['-1', '1.5', '10000', 'x'])('rejects invalid CP %s', points => {
  expect(() => mergeAwards({}, { a: { points } })).toThrow();
});

test('a fixed season and custom dates survive switching and a season rollover', () => {
  const game = 'pokemon-tcg';
  const today = '2026-12-22';
  const custom = switchPeriod(game, today, { period: 2027 });
  expect(custom.period).toEqual({ start: '2026-09-01', end: '2027-08-30' });
  const period = { start: '2026-10-01', end: '2026-10-31' };
  const fixed = switchPeriod(game, '2027-09-01', { ...custom, period });
  expect(fixed.period).toBe(2027);
  expect(switchPeriod(game, today, fixed).period).toEqual(period);
});

test('switching periods leaves manually entered CP uncapped', () => {
  const events = Array.from({ length: 6 }, (_, i) => event(String(i)));
  const awards = Object.fromEntries(events.map(item => [item.id, { points: 50 }]));
  expect(summarize(events, { awards, period: 2027 }).points).toBe(300);
  expect(summarize(events, { awards, period: { start: '2026-09-01', end: '2026-09-30' } }).points).toBe(300);
});

test('last ten orders by round number across tournaments and uses the overall tie rule', () => {
  const newer = event('new', ['W'], ['T']);
  const older = event('old', ...Array(4).fill(['L']), ...Array(8).fill(['W']));
  older.rounds = older.rounds.map((round, i) => ({ ...round, round_num: i + 1 }));
  const stats = summarize([newer, older], { lastTen: true, tieRule: 'half' });
  expect(stats.winRate).toBe('68%');
  expect(stats.trend).toBe('up');
});

test('individual games take the latest games within a match and handle short histories', () => {
  const data = [event('a', ...Array(3).fill(['W','W','W']), ['L','L','W'])];
  expect(summarize(data, { lastTen: true, individual: true }).trend).toBe('up');
  expect(summarize(data, { lastTen: true }).trend).toBe('pending');
});

test('logs replace tournament results only and compare to the whole period', () => {
  const logs = [...Array(10).fill('L'), ...Array(10).fill('W')].map(result => ({ result, created_at: '2026-10-15' }));
  const settings = { source: 'logs' as const, lastTen: true, awards: { a: { points: 70, cents: 100 } } };
  expect(summarize([event('a', ['W'])], settings, 'en-US', 'pokemon-tcg', logs))
    .toMatchObject({ points: 70, prizes: '$1', tournaments: 1, record: '10-10', winRate: '50%',
      trend: 'down' });
  expect(summarize([], { ...settings, tieRule: 'ignore' }, 'en-US', 'pokemon-tcg', Array(10).fill({ result: 'T', created_at: '2026-10-15' })).trend).toBe('pending');
});

test('season logs query only the owner and known outcomes, newest first', async () => {
  const query = {
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(), gte: jest.fn().mockReturnThis(), lt: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(), range: jest.fn().mockResolvedValueOnce({ data: Array(1000).fill({ result: 'W' }) })
      .mockResolvedValueOnce({ data: [{ result: 'T' }, { result: null }] }),
  };
  (createClient as jest.Mock).mockReturnValue(query);
  const results = await fetchSeasonLogs('me', '2026-01-01', '2026-02-28');
  expect(results).toHaveLength(1001);
  expect(results[1000].result).toBe('T');
  expect(query.eq).toHaveBeenCalledWith('user', 'me');
  expect(query.select).toHaveBeenCalledWith('result,created_at');
  expect(query.order).toHaveBeenCalledWith('created_at', { ascending: false });
  expect(query.lt).toHaveBeenCalledWith('created_at', new Date(2026, 2, 1).toISOString());
});

test('last ten is independent and combines both sources in chronological order', () => {
  const settings = { source: 'both' as const, visible: { winRate: false, lastTen: true }, awards: { a: { points: 45 } } };
  expect(shown('pokemon-tcg', settings, 'winRate')).toBe(false);
  expect(shown('pokemon-tcg', settings, 'lastTen')).toBe(true);
  expect(shown('pokemon-pocket', {} , 'lastTen')).toBe(false);
  const tournaments = [event('a', ...Array(5).fill(['W', 'W'])), { ...event('b', ...Array(5).fill(['L'])), date_from: '2026-08-01' }];
  const logs = [...Array(5).fill({ result: 'W', created_at: '2026-10-02' }), ...Array(5).fill({ result: 'L', created_at: '2026-08-20' })];
  expect(summarize(tournaments, settings, 'en', 'pokemon-tcg', logs))
    .toMatchObject({ record: '10-10', trend: 'up', points: 45, tournaments: 2 });
  expect(summarize(tournaments, { ...settings, individual: true }, 'en', 'pokemon-tcg', logs).record).toBe('15-10');
  expect(summarize([event('a', ...Array(12).fill(['W']))], settings).trend).toBe('flat');
});
