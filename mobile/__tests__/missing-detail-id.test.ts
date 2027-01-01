import { supabaseSource } from '@/data/supabase-source';
import { fake } from '../test/fake-supabase';

beforeEach(() => fake.reset());
afterEach(() => {
  jest.restoreAllMocks();
});

it('skips both tournament and round reads without a tournament ID', async () => {
  const from = jest.spyOn(fake, 'from');
  await expect(supabaseSource.getTournament('', 'ptcg')).resolves.toBeNull();
  expect(from).not.toHaveBeenCalled();
});

it('skips the log read without a log ID', async () => {
  const from = jest.spyOn(fake, 'from');
  await expect(supabaseSource.getLog('')).resolves.toBeNull();
  expect(from).not.toHaveBeenCalled();
});

it('still loads a saved log and tournament with its rounds', async () => {
  fake.seed('logs', [{ id: 'log-1' }]);
  fake.seed('tournaments', [{ id: 'event-1' }]);
  fake.seed('tournament rounds', [{ id: 'round-1', tournament: 'event-1', round_num: 1, result: ['W'] }]);

  await expect(supabaseSource.getLog('log-1')).resolves.toMatchObject({ id: 'log-1' });
  await expect(supabaseSource.getTournament('event-1', 'ptcg')).resolves.toMatchObject({
    tournament: { id: 'event-1' },
    rounds: [{ id: 'round-1' }],
  });
});
