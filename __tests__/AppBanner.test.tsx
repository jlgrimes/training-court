import { fireEvent, render, screen } from '@testing-library/react';
import { AppBanner } from '../components/AppBanner';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (text: string) => text,
}));
jest.mock('@vercel/analytics', () => ({ track: jest.fn() }));

const KEY = 'tc-app-banner-dismissed';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36';
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';

function renderWith(userAgent: string, standalone = false) {
  jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  window.matchMedia = jest.fn().mockReturnValue({ matches: standalone });
  return render(<AppBanner />);
}

describe('AppBanner', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('links Android to Google Play', () => {
    renderWith(ANDROID);
    expect(screen.getByRole('link').getAttribute('href')).toContain('play.google.com');
  });

  it('links Chrome on iPhone to the App Store', () => {
    renderWith(`${IOS} CriOS/140.0 Mobile/15E148 Safari/604.1`);
    expect(screen.getByRole('link').getAttribute('href')).toContain('apps.apple.com');
  });

  it.each([
    ['Safari on iPhone', `${IOS} Version/18.0 Mobile/15E148 Safari/604.1`],
    ['desktop', 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0.0.0 Safari/537.36'],
  ])('stays hidden on %s', (_name, userAgent) => {
    renderWith(userAgent);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('stays hidden in an installed web app', () => {
    renderWith(ANDROID, true);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('stays hidden for good once closed', () => {
    const { unmount } = renderWith(ANDROID);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region')).toBeNull();
    unmount();

    renderWith(ANDROID);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('respects an old dismissal from the marketing site', () => {
    window.localStorage.setItem(KEY, '1');
    renderWith(ANDROID);
    expect(screen.queryByRole('region')).toBeNull();
  });
});
