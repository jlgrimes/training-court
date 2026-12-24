import { act, render } from '@testing-library/react';
import { VisitAnalytics } from '../../components/analytics/VisitAnalytics';
import { trackEvent } from '../../lib/analytics';

let mockUser: { id: string } | null = null;
jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../../app/recoil/atoms/user', () => ({ userAtom: 'user' }));
jest.mock('recoil', () => ({ useRecoilValue: () => mockUser }));

const sent = () => jest.mocked(trackEvent).mock.calls.map(([event, options]) => [event, options?.userId]);

beforeEach(() => {
  jest.mocked(trackEvent).mockClear();
  window.sessionStorage.clear();
  mockUser = null;
});

it('counts one open per player and tab, even when a save reloads the page', () => {
  const page = render(<VisitAnalytics />);
  expect(sent()).toEqual([]);
  mockUser = { id: 'first' };
  page.rerender(<VisitAnalytics />);
  mockUser = { id: 'first' };
  page.rerender(<VisitAnalytics />);
  page.unmount();
  const reloaded = render(<VisitAnalytics />);
  mockUser = null;
  reloaded.rerender(<VisitAnalytics />);
  mockUser = { id: 'second' };
  reloaded.rerender(<VisitAnalytics />);
  expect(sent()).toEqual([['app_opened', 'first'], ['app_opened', 'second']]);
});

it('counts a return only after half an hour away', () => {
  jest.useFakeTimers();
  mockUser = { id: 'first' };
  render(<VisitAnalytics />);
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
