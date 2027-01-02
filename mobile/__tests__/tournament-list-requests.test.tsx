import { screen } from '@testing-library/react-native';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';

afterEach(() => { jest.restoreAllMocks(); });

test('a single-pane tournament list only requests the list, rounds and deck batch', async () => {
  fake.reset();
  const events = Array.from({ length: 10 }, (_, i) => ({
    id: 't-' + i, user: USER.id, name: 'Event ' + i, date_from: '2026-02-12T12:00:00Z', date_to: '2026-02-12T12:00:00Z',
  }));
  fake.seed('tournaments', events);
  const reads = jest.spyOn(fake, 'from');
  const rpc = jest.spyOn(fake, 'rpc');

  await renderApp('/tournaments');
  await screen.findByText('Event 0');

  expect({
    tournaments: reads.mock.calls.filter(([table]) => table === 'tournaments').length,
    rounds: reads.mock.calls.filter(([table]) => table === 'tournament rounds').length,
    decks: rpc.mock.calls.filter(([fn]) => fn === 'get_tournament_decks').length,
  }).toEqual({ tournaments: 1, rounds: 1, decks: 1 });
});
