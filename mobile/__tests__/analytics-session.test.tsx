import { renderHook } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';
import { AppState, type AppStateStatus } from 'react-native';
import { track } from '@/lib/analytics';
import { rememberUpdateRestart } from '@/lib/update-restart';
import { SHEETS, useMobileAnalytics } from '@/lib/use-mobile-analytics';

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

const events = () => jest.mocked(track).mock.calls.map(([, event]) => event);
const player = { ready: true, userId: 'first', isDemo: false };

async function visit(paths: string[]) {
  let path = paths[0];
  const { rerender, unmount } = await renderHook(() => useMobileAnalytics(player, path));
  for (path of paths.slice(1)) await rerender(undefined);
  return { unmount };
}

test('adding a round counts the editor once and not the tournament again', async () => {
  await visit(['/tournaments/a', '/round-edit', '/deck-picker', '/round-edit', '/tournaments/a', '/round-edit', '/tournaments/a']);
  expect(events()).toEqual(['app_opened', 'tournament_viewed', 'round_editor_opened', 'round_editor_opened']);
});

test('closing a sheet onto a different screen counts that screen', async () => {
  await visit(['/tournaments', '/tournament-edit', '/deck-picker', '/tournament-edit', '/tournaments', '/tournaments/new', '/tournaments', '/', '/import-log', '/logs/new']);
  expect(events()).toEqual([
    'app_opened', 'tournaments_viewed', 'tournament_editor_opened', 'tournament_viewed', 'tournaments_viewed',
    'battle_logs_viewed', 'log_import_opened', 'battle_log_viewed',
  ]);
});

test('every sheet in the navigator is on the list', () => {
  const layout = readFileSync(join(__dirname, '../src/app/_layout.tsx'), 'utf8');
  const routes = [...layout.matchAll(/<Stack\.Screen name="([\w-]+)" options=\{(?:sheet\(|\{ presentation: 'transparentModal')/g)].map(m => '/' + m[1]);
  expect(routes.length).toBeGreaterThan(5);
  expect([...SHEETS].sort()).toEqual(routes.sort());
});

test('restarting into an update is not another open, but the next launch is', async () => {
  await rememberUpdateRestart();
  const restart = await visit(['/', '/stats']);
  expect(events()).toEqual(['stats_viewed']);
  await restart.unmount();
  jest.mocked(track).mockClear();
  await visit(['/']);
  expect(events()).toEqual(['app_opened', 'battle_logs_viewed']);
});

test('an old restart marker does not hide a real open', async () => {
  const now = Date.now();
  const clock = jest.spyOn(Date, 'now').mockReturnValue(now - 61_000);
  await rememberUpdateRestart();
  clock.mockRestore();
  await visit(['/']);
  expect(events()).toEqual(['app_opened', 'battle_logs_viewed']);
});

test('coming back counts only after half an hour away', async () => {
  let change: (state: AppStateStatus) => void = () => undefined;
  const listen = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    change = listener as typeof change;
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
  });
  await visit(['/']);
  jest.mocked(track).mockClear();
  const start = Date.now();
  const clock = jest.spyOn(Date, 'now');
  const away = (minutes: number) => {
    clock.mockReturnValue(start);
    change('background');
    clock.mockReturnValue(start + minutes * 60_000);
    change('inactive');
    change('active');
  };
  away(29);
  expect(events()).toEqual([]);
  away(30);
  change('active');
  expect(events()).toEqual(['app_foregrounded']);
  clock.mockRestore();
  listen.mockRestore();
});
