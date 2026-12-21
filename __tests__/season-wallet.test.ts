import { seasonFor, summarize, type SeasonEvent } from '../components/season-wallet/season';
import { fetchSeason } from '../components/season-wallet/fetch-season';
import { createClient } from '../utils/supabase/client';

jest.mock('../utils/supabase/client', () => ({ createClient: jest.fn() }));

const event = (id: string, ...results: string[][]): SeasonEvent => ({
  id, name: id, date_from: '2026-09-01', rounds: results.map(result => ({ result })),
});

test('the Pokémon season includes the start and last day and stops at today', async () => {
  expect(await fetchSeason('me', 'pokemon-tcg', '2026-08-31')).toEqual([]);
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
