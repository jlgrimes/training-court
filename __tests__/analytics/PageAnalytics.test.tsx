import { act, render } from '@testing-library/react';
import { getPageEvent } from '../../components/analytics/page-event';
import { PageAnalytics } from '../../components/analytics/PageAnalytics';
import { trackEvent } from '../../lib/analytics';

let mockUser: { id: string } | null = null;
let mockPath = '/home';
jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../../app/recoil/atoms/user', () => ({ userAtom: 'user' }));
jest.mock('recoil', () => ({ useRecoilValue: () => mockUser }));
jest.mock('next/navigation', () => ({ usePathname: () => mockPath }));

const sent = () => jest.mocked(trackEvent).mock.calls.map(([event, options]) => [event, options?.userId]);

beforeEach(() => {
  jest.mocked(trackEvent).mockClear();
  window.sessionStorage.clear();
  mockUser = null;
  mockPath = '/home';
});

it.each([
  ['/home', 'home_viewed'], ['/ptcg/logs', 'battle_logs_viewed'], ['/logs', 'battle_logs_viewed'],
  ['/ptcg/logs/secret', 'battle_log_viewed'], ['/logs/secret', 'battle_log_viewed'],
  ['/ptcg/tournaments', 'tournaments_viewed'], ['/tournaments/secret', 'tournament_viewed'],
  ['/ptcg/stats', 'stats_viewed'], ['/ptcg/deckbuilder', 'decklists_viewed'],
  ['/ptcg/deckbuilder/new', 'decklist_started'], ['/ptcg/deckbuilder/secret', 'decklist_viewed'],
  ['/preferences', 'profile_viewed'],
])('%s is %s', (path, event) => expect(getPageEvent(path)).toEqual({ event }));

it('marks Pocket pages and ignores the rest', () => {
  expect(getPageEvent('/pocket')).toEqual({ event: 'pocket_games_viewed', game: 'pokemon-pocket' });
  expect(getPageEvent('/pocket/tournaments')).toEqual({ event: 'tournaments_viewed', game: 'pokemon-pocket' });
  expect(getPageEvent('/pocket/tournaments/secret')).toEqual({ event: 'tournament_viewed', game: 'pokemon-pocket' });
  for (const path of ['/', '/login', '/admin', '/reset-password', '/friend-request/secret']) expect(getPageEvent(path)).toBeNull();
});

it('counts one open per tab and one view per page, even when a save reloads the page', () => {
  const page = render(<PageAnalytics />);
  expect(sent()).toEqual([]);
  mockUser = { id: 'first' };
  page.rerender(<PageAnalytics />);
  mockUser = { id: 'first' };
  page.rerender(<PageAnalytics />);
  mockPath = '/tournaments/secret';
  page.rerender(<PageAnalytics />);
  page.unmount();
  mockPath = '/ptcg/logs';
  const reloaded = render(<PageAnalytics />);
  mockUser = null;
  reloaded.rerender(<PageAnalytics />);
  mockUser = { id: 'second' };
  reloaded.rerender(<PageAnalytics />);
  expect(sent()).toEqual([
    ['app_opened', 'first'], ['home_viewed', 'first'], ['tournament_viewed', 'first'], ['battle_logs_viewed', 'first'],
    ['app_opened', 'second'], ['battle_logs_viewed', 'second'],
  ]);
  expect(JSON.stringify(jest.mocked(trackEvent).mock.calls)).not.toContain('secret');
});

it('counts a return only after half an hour away', () => {
  jest.useFakeTimers();
  mockUser = { id: 'first' };
  render(<PageAnalytics />);
  jest.mocked(trackEvent).mockClear();
  const show = (hidden: boolean) => act(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  show(true); jest.advanceTimersByTime(60_000); show(false);
  expect(sent()).toEqual([]);
  show(true); jest.advanceTimersByTime(30 * 60_000); show(false); show(false);
  expect(sent()).toEqual([['app_foregrounded', 'first']]);
  jest.useRealTimers();
});
