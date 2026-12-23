import { renderHook } from '@testing-library/react-native';
import { track } from '@/lib/analytics';
import { useMobileAnalytics } from '@/lib/use-mobile-analytics';

jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));

test('sign-in differs from a restored session; route values never leave the device', async () => {
  const state = { ready: false, userId: null as string | null, isDemo: false };
  let path = '/sign-in';
  const { rerender } = await renderHook(() => useMobileAnalytics(state, path));
  state.ready = true;
  await rerender(undefined);
  state.userId = 'first';
  await rerender(undefined);
  path = '/tournaments/private-id';
  await rerender(undefined);
  await rerender(undefined);
  path = '/stats/private-deck';
  await rerender(undefined);
  path = '/unknown';
  await rerender(undefined);
  state.isDemo = true;
  await rerender(undefined);
  await renderHook(() => useMobileAnalytics({ ready: true, isDemo: false, userId: 'second' }, '/'));
  expect(jest.mocked(track).mock.calls).toEqual([
    [['live', 'first'], 'sign_in_completed'], [['live', 'first'], 'app_opened'],
    [['live', 'first'], 'tournament_viewed'], [['live', 'first'], 'deck_stats_viewed'],
    [['live', 'second'], 'app_opened'], [['live', 'second'], 'battle_logs_viewed'],
  ]);
});
