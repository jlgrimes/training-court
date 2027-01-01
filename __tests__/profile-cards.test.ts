import { awardChanges, saveTournament } from '../components/profile-cards/tournamentAwards';
import { loadCard, writeCard } from '../components/profile-cards/useProfileCardSettings';
import { metricsFor, shown, seasonFor, switchPeriod, summarize, type SeasonSummary } from '../components/profile-cards/season';
import { fetchSeason, fetchSummary } from '../components/profile-cards/fetch-season';
import { createClient } from '../utils/supabase/client';

jest.mock('../utils/supabase/client', () => ({ createClient: jest.fn() }));

const results = (...groups: [string[], number][]): SeasonSummary => ({
  tournaments: 1, points: 0, cents: 0, groups: groups.map(([result, n]) => ({ result, n })),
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

test('grouped results format money and records without expanding counts', () => {
  const data = { ...results([['W','L','W'], 1], [['T'], 1], [['L'], 1]), tournaments: 3, points: 110, cents: 10030 };
  expect(summarize(data, {})).toEqual({ points: 110, prizes: '$100.30', record: '1-1-1', winRate: '33%', tournaments: 3 });
  expect(summarize({ ...results(), tournaments: 0 }, {})).toEqual({ points: 0, prizes: '$0', record: '0-0', winRate: '—', tournaments: 0 });
});

test.each(['pokemon-tcg', 'pokemon-pocket'] as const)('pages %s independently of the Home preview', async game => {
  const query = {
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(), gte: jest.fn().mockReturnThis(), lte: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(), range: jest.fn().mockReturnThis(),
    returns: jest.fn().mockResolvedValueOnce({ data: Array(200).fill({ id: 'a' }) })
      .mockResolvedValueOnce({ data: [{ id: 'last' }] }),
  };
  (createClient as jest.Mock).mockReturnValue(query);
  const events = await fetchSeason('me', game, '2026-12-19');
  expect(events).toHaveLength(201);
  expect(query.from).toHaveBeenCalledWith(game === 'pokemon-tcg' ? 'tournaments' : 'pocket_tournaments');
  expect(query.eq).toHaveBeenCalledWith('user', 'me');
  expect(query.select).toHaveBeenCalledWith(game === 'pokemon-tcg'
    ? 'id,name,date_from,money_earned,championship_points' : 'id,name,date_from,money_earned');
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
  const data = { ...results([['W','L','W'], 1], [['T'], 1]), points: 50 };
  expect(summarize(data, {}).record).toBe('1-0-1');
  expect(summarize(data, { individual: true }))
    .toMatchObject({ record: '2-1-1', winRate: '50%', points: 50, tournaments: 1 });
});

test('CP is the default TCG stat and can be hidden independently of scoring', () => {
  expect(metricsFor('pokemon-tcg')[0]).toBe('cp');
  expect(shown('pokemon-tcg', {}, 'cp')).toBe(true);
  const settings = { visible: { cp: false } };
  expect(shown('pokemon-tcg', settings, 'cp')).toBe(false);
  expect(summarize({ ...results(), points: 30 }, settings).points).toBe(30);
  expect(metricsFor('pokemon-pocket')).not.toContain('cp');
});

test('TPCi match points credit ties without changing CP or record', () => {
  const events = { ...results([['W'], 2], [['L'], 1], [['T'], 1]), points: 80 };
  const settings = { useMatchPoints: true };
  expect(summarize(events, {}).winRate).toBe('50%');
  expect(summarize(events, settings)).toMatchObject({ winRate: '58%', record: '2-1-1', points: 80 });
  expect(summarize(events, { ...settings, individual: true }).winRate).toBe('58%');
  expect(summarize(events, settings, 'en', 'pokemon-pocket').winRate).toBe('50%');
  expect(summarize(results([['T'], 1]), settings).winRate).toBe('33%');
  expect(summarize(results(), settings).winRate).toBe('—');
});

test.each([
  ['zero', '50%', '60%'], ['ignore', '67%', '75%'], ['third', '58%', '67%'], ['half', '63%', '70%'],
] as const)('tie rule %s overrides legacy scoring and preserves the record', (tieRule, winRate, gameRate) => {
  const events = results([['W','W'], 1], [['W'], 1], [['L'], 1], [['T'], 1]);
  const settings = { tieRule, useMatchPoints: true };
  expect(summarize(events, settings)).toMatchObject({ winRate, record: '2-1-1' });
  expect(summarize(events, { ...settings, individual: true })).toMatchObject({ winRate: gameRate, record: '3-1-1' });
});

test('ignoring ties leaves an all-tie record without a percentage', () => {
  expect(summarize(results([['T'], 1]), { tieRule: 'ignore' }))
    .toMatchObject({ winRate: '—', record: '0-0-1' });
});

test('tournament and profile card edits use the same fields and distinguish zero from blank', () => {
  expect(awardChanges('pokemon-tcg', { points: '0', usd: '' })).toEqual({ championship_points: 0, money_earned: null });
  expect(awardChanges('pokemon-tcg', { points: '' })).toEqual({ championship_points: null });
  expect(awardChanges('pokemon-pocket', { points: '20', usd: '10.01' })).toEqual({ money_earned: 10.01 });
});

test('CP updates are owner-scoped, compare the original value and leave prizes alone', async () => {
  const q = cardQuery();
  q.single.mockResolvedValue({ data: { id: 'cup' }, error: null });
  const updateCache = jest.fn();
  await saveTournament(updateCache, 'pokemon-tcg', 'owner', 'cup', { points: '30' }, { championship_points: 10, money_earned: 25 });
  expect(updateCache).toHaveBeenCalledWith(['tournament-awards', 'pokemon-tcg', 'cup'], expect.any(Function), { revalidate: false });
  expect(q.from).toHaveBeenCalledWith('tournaments');
  expect(q.update).toHaveBeenCalledWith({ championship_points: 30 });
  expect(q.eq.mock.calls).toEqual([['id','cup'], ['user','owner'], ['championship_points',10]]);
});

test('Pocket dollar edits guard against stale writes and never query CP', async () => {
  const q = cardQuery();
  q.single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });
  await expect(saveTournament(jest.fn(), 'pokemon-pocket', 'owner', 'cup', { usd: '51.25' }, { money_earned: null }))
    .rejects.toMatchObject({ code: 'PGRST116' });
  expect(q.from).toHaveBeenCalledWith('pocket_tournaments');
  expect(q.update).toHaveBeenCalledWith({ money_earned: 51.25 });
  expect(q.is).toHaveBeenCalledWith('money_earned', null);
});

test.each(['-1', '1.5', '10000', 'x'])('rejects invalid CP %s', points => {
  expect(() => awardChanges('pokemon-tcg', { points })).toThrow();
});

test.each(['-1','1.234','10000000','x'])('rejects invalid USD %s', usd => {
  expect(() => awardChanges('pokemon-tcg', { usd })).toThrow();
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

test('season results use one RPC with local-day log bounds, even for large accounts', async () => {
  const summary = { ...results([['W'], 20000], [['L'], 10000]), points: 300 };
  const rpc = jest.fn().mockResolvedValue({ data: summary, error: null });
  (createClient as jest.Mock).mockReturnValue({ rpc });
  const data = await fetchSummary('pokemon-tcg', '2026-01-01', '2026-02-28', false, true);
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith('profile_card_summary', {
    p_game: 'pokemon-tcg', p_rounds: false, p_logs: true,
    p_start: '2026-01-01', p_through: '2026-02-28',
    p_log_start: new Date(2026, 0, 1).toISOString(), p_log_end: new Date(2026, 2, 1).toISOString(),
  });
  expect(summarize(data, {})).toMatchObject({ points: 300, record: '20000-10000', winRate: '67%' });
});

test('combined records work with win rate hidden', () => {
  const settings = { source: 'both' as const, visible: { winRate: false } };
  expect(shown('pokemon-tcg', settings, 'winRate')).toBe(false);
  const summary = results([['W','W'], 5], [['L'], 10], [['W'], 5]);
  expect(summarize(summary, settings).record).toBe('10-10');
  expect(summarize(summary, { ...settings, individual: true }).record).toBe('15-10');
});

function cardQuery() {
  const query = {
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
    is: jest.fn().mockReturnThis(), insert: jest.fn().mockReturnThis(), update: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn(), single: jest.fn(),
  };
  (createClient as jest.Mock).mockReturnValue(query);
  return query;
}

test('only seeds the signed-in player’s missing card from this browser', async () => {
  const q = cardQuery();
  const settings = { individual: true };
  localStorage.setItem('season-card:me:pokemon-tcg', JSON.stringify({ ...settings, awards: { a: { points: 25 } } }));
  q.maybeSingle.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { settings: {}, revision: 2 } });
  q.single.mockResolvedValue({ data: { settings, revision: 1 } });
  expect(await loadCard('me', 'pokemon-tcg')).toEqual({ settings, revision: 1 });
  expect(q.insert).toHaveBeenCalledWith({ user_id: 'me', game: 'pokemon-tcg', settings });
  expect(await loadCard('me', 'pokemon-tcg')).toEqual({ settings: {}, revision: 2 });
  expect(q.insert).toHaveBeenCalledTimes(1);
  localStorage.clear();
});

test('profile_cards persists preferences only and checks the revision', async () => {
  const q = cardQuery();
  q.single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });
  const settings = { individual: true, awards: { a: { points: 1, cents: 200 } } };
  await expect(writeCard('me', 'pokemon-tcg', { settings, revision: 3 }, { individual: false }))
    .rejects.toMatchObject({ code: 'PGRST116' });
  expect(q.from).toHaveBeenCalledWith('profile_cards');
  expect(q.eq).toHaveBeenCalledWith('revision', 3);
  expect(q.update).toHaveBeenCalledWith({ revision: 4, settings: { individual: false } });
});

test('invalid summaries trigger a card retry instead of crashing Home', async () => {
  const rpc = jest.fn().mockResolvedValue({ data: [], error: null });
  (createClient as jest.Mock).mockReturnValue({ rpc });
  await expect(fetchSummary('pokemon-tcg', '2026-01-01', '2026-02-28', true, true))
    .rejects.toThrow('Invalid season summary');
});
