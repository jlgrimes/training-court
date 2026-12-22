import { render, screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { HideOnAuthPages } from '../../components/auth/HideOnAuthPages';

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }));

const renderAt = (pathname: string) => {
  (usePathname as jest.Mock).mockReturnValue(pathname);
  render(<HideOnAuthPages><nav>App navigation</nav></HideOnAuthPages>);
};

describe('HideOnAuthPages', () => {
  it.each(['/login', '/forgot-password', '/reset-password', '/auth/confirm'])(
    'hides navigation on %s',
    (pathname) => {
      renderAt(pathname);
      expect(screen.queryByText('App navigation')).toBeNull();
    },
  );

  it.each(['/home', '/ptcg/logs', '/preferences'])('keeps navigation on %s', (pathname) => {
    renderAt(pathname);
    expect(screen.getByText('App navigation')).toBeTruthy();
  });
});
