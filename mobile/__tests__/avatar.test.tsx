/** Profile > avatar: pick a trainer, same choices and same write as the website. */
import { fireEvent, screen } from '@testing-library/react-native';

import { avatarFile, avatarUrl } from '@/lib/avatar';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { waitForRoute, writesTo } from '../test/helpers';
import { nav } from '../test/nav';

beforeEach(() => fake.reset());

const seed = (avatar: string | null) => fake.seed('user data', [{ id: USER.id, live_screen_name: 'comp0cker', avatar }]);

test('stored values are file names or whole paths', () => {
  expect(avatarUrl('nate.png')).toBe(avatarUrl('/assets/trainers/nate.png'));
  expect(['nate.png', '/assets/trainers/nate.png', '\\assets\\trainers\\nate.png'].map(avatarFile)).toEqual(['nate.png', 'nate.png', 'nate.png']);
});

test('tapping the avatar opens the picker; tapping a trainer saves and closes', async () => {
  seed('/assets/trainers/nate.png');
  await renderApp('/profile');
  await fireEvent.press(await screen.findByLabelText('Select an avatar'));
  await waitForRoute('/avatar-picker');
  expect((await screen.findByLabelText('nate')).props.accessibilityState.selected).toBe(true);
  // Held back, as on the website.
  expect(screen.queryByLabelText('bunny')).toBeNull();
  await fireEvent.press(screen.getByLabelText('black belt'));
  await waitForRoute('/profile');
  expect(writesTo('user data')).toEqual([expect.objectContaining({ values: { id: USER.id, avatar: 'black-belt.png' } })]);
});

test('a held-back avatar still shows for the player who has it, and tapping it changes nothing', async () => {
  seed('cynthia.png');
  await renderApp('/profile');
  await fireEvent.press(await screen.findByLabelText('Select an avatar'));
  await fireEvent.press(await screen.findByLabelText('cynthia'));
  await waitForRoute('/profile');
  expect(writesTo('user data')).toEqual([]);
});

test('a failed save says so and stays open', async () => {
  seed(null);
  await renderApp('/avatar-picker');
  fake.failNext = { table: 'user data', op: 'insert', message: 'offline' };
  await fireEvent.press(await screen.findByLabelText('steven'));
  await screen.findByText(/Could not save avatar/);
  expect(nav.top.pathname).toBe('/avatar-picker');
});
