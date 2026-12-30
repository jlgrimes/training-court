/**
 * Sign in / out, profile, and account deletion (which must keep logs and tournaments:
 * the website's /api/account/delete only scrubs the profile and removes the sign-in).
 */
import { screen, waitFor } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { pressLabel, pressText, type } from '../test/helpers';

beforeEach(() => fake.reset());

test('sign in: wrong password shows the error, right password opens the logs', async () => {
  fake.users.push({ ...USER, password: 'pikachu123' });
  fake.seed('user data', [{ id: USER.id, live_screen_name: 'Ash', avatar: null }]);
  await renderApp('/', { signedIn: false });
  await type(await screen.findByTestId('sign-in-email'), ' ' + USER.email + ' ');
  await type(screen.getByTestId('sign-in-password'), 'wrong');
  await pressText('Sign in');
  expect(await screen.findByText('Invalid login credentials')).toBeTruthy();
  await type(screen.getByTestId('sign-in-password'), 'pikachu123');
  await pressText('Sign in');
  expect(await screen.findByText('No battle logs yet')).toBeTruthy();
});

test('sign in: a forgotten password opens the website reset page', async () => {
  await renderApp('/', { signedIn: false });
  await pressText('Forgot Password?');
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1);
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://www.trainingcourt.app/forgot-password');
});

test('profile shows the PTCGL username and email; sign out returns to sign in', async () => {
  await renderApp('/profile', { screenName: 'Bassoonboy135' });
  expect(await screen.findAllByText('Bassoonboy135')).toHaveLength(2);
  expect(screen.getByText(USER.email)).toBeTruthy();
  await pressText('Sign out');
  expect(await screen.findByTestId('sign-in-email')).toBeTruthy();
});

test('delete account calls the website route with this session, keeps logs and tournaments, signs out', async () => {
  fake.seed('logs', [{ id: 'log-1', user: USER.id, result: 'W', log: 'x' }]);
  fake.seed('tournaments', [{ id: 't-1', user: USER.id, name: 'Cup', date_from: '2026-01-01T12:00:00.000Z', date_to: '2026-01-01T12:00:00.000Z' }]);
  fake.seed('tournament rounds', [{ id: 'r-1', tournament: 't-1', user: USER.id, round_num: 1, result: ['W'] }]);
  const fetchMock = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ success: true, deletionMode: 'soft' }) }));
  (globalThis as any).fetch = fetchMock;
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    void buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });

  await renderApp('/profile');
  await pressText('Delete account');
  expect(await screen.findByTestId('sign-in-email')).toBeTruthy();

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { method: string; headers: Record<string, string> }];
  expect(url).toBe('https://www.trainingcourt.app/api/account/delete');
  expect(init.method).toBe('POST');
  expect(init.headers.Authorization).toBe('Bearer token-' + USER.id);
  expect(init.headers.Cookie).toMatch(/^sb-abcdefgh-auth-token=base64-/);
  // The app itself never deletes data rows.
  expect(fake.writes.filter((w) => w.op === 'delete')).toEqual([]);
  expect(fake.rows('logs')).toHaveLength(1);
  expect(fake.rows('tournaments')).toHaveLength(1);
  expect(fake.rows('tournament rounds')).toHaveLength(1);
  expect(fake.session).toBeNull();
});

test('delete account failure keeps the user signed in and shows the error', async () => {
  (globalThis as any).fetch = jest.fn(async () => ({ ok: false, status: 500, json: async () => ({ error: 'Missing SUPABASE_SERVICE_ROLE_KEY on the server.' }) }));
  const alerts: string[] = [];
  jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => {
    alerts.push(title + ': ' + (message ?? ''));
    void buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });
  await renderApp('/profile');
  await pressText('Delete account');
  await waitFor(() => expect(alerts[1]).toBe('Could not delete your account: Missing SUPABASE_SERVICE_ROLE_KEY on the server.'));
  expect(fake.session).not.toBeNull();
  expect(screen.getByText('Delete account')).toBeTruthy();
});

void pressLabel;
