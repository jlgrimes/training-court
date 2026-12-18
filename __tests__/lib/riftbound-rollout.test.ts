import { isGameEnabled, normalizePreferredGames } from '@/lib/game-preferences';
import { getRecord } from '@/components/tournaments/utils/tournaments.utils';

it('keeps the existing games independently selectable alongside Riftbound', () => {
  for (const game of ['pokemon-tcg', 'pokemon-pocket'] as const) {
    const games = normalizePreferredGames([game]);
    expect(isGameEnabled(games, game)).toBe(true);
    expect(isGameEnabled(games, game === 'pokemon-tcg' ? 'pokemon-pocket' : 'pokemon-tcg')).toBe(false);
  }
  expect(normalizePreferredGames(['pokemon-tcg', 'pokemon-pocket'])).toEqual(['pokemon-tcg', 'pokemon-pocket']);
  expect(normalizePreferredGames(null)).toEqual([]);
});

it('preserves all saved games without opting users into Riftbound by default', () => {
  const games = ['pokemon-tcg', 'pokemon-pocket', 'riftbound'];
  expect(normalizePreferredGames([...games, 'unknown'])).toEqual(games);
  expect(normalizePreferredGames(['riftbound'])).toEqual(['riftbound']);
  expect(normalizePreferredGames([])).toEqual([]);
});

it('keeps single games, multiple games and draws in legacy tournament records', () => {
  expect(getRecord([{ result: ['W'] }, { result: ['L', 'W', 'L'] }, { result: ['T'] }])).toBe('1-1-1');
  expect(getRecord([{ result: ['W', 'W'] }, { result: ['L'] }])).toBe('1-1');
});
