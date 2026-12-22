/** PostHog feature flags: off unless PostHog says yes, and TC Wrapped stays hidden while its flag is off. */
import { act, screen, waitFor } from '@testing-library/react-native';
import { AppState, Platform } from 'react-native';

import { createFlagReader, readFlag } from '@/lib/flags';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { nav } from '../test/nav';

jest.mock('@/lib/flags', () => ({ ...jest.requireActual('@/lib/flags'), readFlag: jest.fn() }));

const config = { token: 'phc_test', project: '826101', development: false };
const answer = (body: unknown, ok = true) => jest.fn().mockResolvedValue({ ok, status: ok ? 200 : 503, json: async () => body });

describe('createFlagReader', () => {
  test('on only when PostHog says so for this player', async () => {
    const send = answer({ flags: { 'tc-wrapped': { enabled: true } } });
    expect(await createFlagReader(config, send)(['live', 'player'], 'tc-wrapped')).toBe(true);
    const [url, request] = send.mock.calls[0];
    expect(url).toBe('https://us.i.posthog.com/flags?v=2');
    expect(JSON.parse(request.body)).toEqual({
      api_key: config.token, distinct_id: 'player', geoip_disable: true,
      person_properties: { user_id: 'player', platform: Platform.OS, app_version: expect.any(String) },
    });
    for (const flags of [{}, { 'tc-wrapped': { enabled: false } }, undefined]) {
      expect(await createFlagReader(config, answer({ flags }))(['live', 'player'], 'tc-wrapped')).toBe(false);
    }
  });

  test('never asks for demo, signed-out or misconfigured builds', async () => {
    const send = answer({ flags: { 'tc-wrapped': { enabled: true } } });
    expect(await createFlagReader(config, send)(['demo', 'player'], 'tc-wrapped')).toBe(false);
    expect(await createFlagReader(config, send)(['live', null], 'tc-wrapped')).toBe(false);
    expect(await createFlagReader({ ...config, project: 'other' }, send)(['live', 'player'], 'tc-wrapped')).toBe(false);
    expect(await createFlagReader({ ...config, token: '' }, send)(['live', 'player'], 'tc-wrapped')).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  test('an outage is an error, not an "off"', async () => {
    await expect(createFlagReader(config, answer({}, false))(['live', 'player'], 'tc-wrapped')).rejects.toThrow('503');
    await expect(createFlagReader(config, answer({ flags: {}, errorsWhileComputingFlags: true }))(['live', 'player'], 'tc-wrapped')).rejects.toThrow('incomplete');
  });
});

describe('TC Wrapped behind its flag', () => {
  beforeEach(() => {
    fake.reset();
    // Only the date is faked: the banner shows in December and January.
    jest.useFakeTimers({
      now: new Date(2026, 11, 21, 15),
      doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    });
    fake.seed('logs', [{ user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', created_at: '2026-12-20T18:00:00.000Z' }]);
  });
  afterEach(() => jest.useRealTimers());
  const flag = readFlag as jest.Mock;

  test('off: no banner, and a direct link goes home', async () => {
    flag.mockReset().mockResolvedValue(false);
    await renderApp('/');
    await screen.findByText(/1 game/, {}, { timeout: 8000 });
    await waitFor(() => expect(flag).toHaveBeenCalledWith(['live', USER.id], 'tc-wrapped'));
    expect(screen.queryByText('Your 2026 Wrapped')).toBeNull();
    await renderApp('/wrapped');
    await waitFor(() => expect(nav.top.pathname).toBe('/'));
  });

  test('on: the banner shows', async () => {
    flag.mockReset().mockResolvedValue(true);
    await renderApp('/');
    await screen.findByText('Your 2026 Wrapped', {}, { timeout: 8000 });
  });

  test('turned on while the app was away: the banner shows on return, with one request', async () => {
    const listeners = new Set<(state: string) => void>();
    // Swapped by hand: it's already a mock, and restoring a spy on it would leave it returning nothing.
    const original = AppState.addEventListener;
    AppState.addEventListener = ((_: string, listener: (state: string) => void) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    }) as never;
    try {
      flag.mockReset().mockResolvedValue(false);
      await renderApp('/');
      await screen.findByText(/1 game/, {}, { timeout: 8000 });
      await waitFor(() => expect(flag).toHaveBeenCalled());
      expect(screen.queryByText('Your 2026 Wrapped')).toBeNull();
      flag.mockClear().mockResolvedValue(true);
      await act(async () => listeners.forEach((listener) => listener('active')));
      await screen.findByText('Your 2026 Wrapped', {}, { timeout: 8000 });
      expect(flag).toHaveBeenCalledTimes(1);
    } finally {
      AppState.addEventListener = original;
    }
  });

  test('PostHog unreachable: stays hidden and the list still loads', async () => {
    flag.mockReset().mockRejectedValue(new Error('offline'));
    await renderApp('/');
    await screen.findByText(/1 game/, {}, { timeout: 8000 });
    await waitFor(() => expect(flag).toHaveBeenCalled());
    expect(screen.queryByText('Your 2026 Wrapped')).toBeNull();
  });
});
