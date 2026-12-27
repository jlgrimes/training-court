/** Profile > Name: optional, private, and only asked for when TC Wrapped (which uses it) is on. */
import { act, screen, waitFor } from '@testing-library/react-native';

import { firstName } from '@/lib/first-name';
import { readFlag } from '@/lib/flags';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { pressText, type, waitForRoute, writesTo } from '../test/helpers';
import { nav } from '../test/nav';

jest.mock('@/lib/flags', () => ({ ...jest.requireActual('@/lib/flags'), readFlag: jest.fn() }));
const flag = readFlag as jest.Mock;

beforeEach(() => {
  fake.reset();
  flag.mockReset().mockResolvedValue(true);
});

test.each([
  ['Jared Grimes', 'Jared'], ['  Mary  Jane Watson ', 'Mary'], ['Jean-Luc Picard', 'Jean-Luc'], ['Ash', 'Ash'], ['山田\u3000太郎', '山田'], ['', null], ['   ', null], [null, null], [undefined, null],
])('first name of %p is %p', (name, first) => expect(firstName(name)).toBe(first));

test('add, change and remove a name', async () => {
  await renderApp('/profile', { screenName: 'comp0cker' });
  await pressText('Name');
  await waitForRoute('/name-edit');
  await type(await screen.findByTestId('name-field'), '  Jared Grimes ');
  await pressText('Save');
  await waitForRoute('/profile');
  await screen.findByText('Jared Grimes');
  expect(writesTo('player_names')).toEqual([expect.objectContaining({ op: 'insert', values: { id: USER.id, name: 'Jared Grimes' } })]);
  // The public row is left alone.
  expect(writesTo('user data')).toEqual([]);

  await act(async () => nav.push({ pathname: '/name-edit', params: {} }));
  await type(await screen.findByTestId('name-field'), ' ');
  await pressText('Save');
  await waitForRoute('/profile');
  expect(fake.rows('player_names')).toEqual([]);
  expect(writesTo('player_names', 'delete')[0].filters).toEqual([['id', USER.id]]);
});

test('a failed save says so and keeps what was typed', async () => {
  fake.failNext = { table: 'player_names', op: 'insert', message: 'offline' };
  await renderApp('/name-edit');
  await type(await screen.findByTestId('name-field'), 'Jared');
  await pressText('Save');
  await screen.findByText('Could not save your name. Please try again.');
  expect(screen.getByTestId('name-field').props.value).toBe('Jared');
  expect(nav.top.pathname).toBe('/name-edit');
});

test('players without TC Wrapped are not asked for a name', async () => {
  flag.mockResolvedValue(false);
  await renderApp('/profile', { screenName: 'comp0cker' });
  await screen.findAllByText('comp0cker');
  await waitFor(() => expect(flag).toHaveBeenCalled());
  expect(screen.queryByText('Name')).toBeNull();
});
