import { render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { useRecoilValue } from 'recoil';
import Login from '../../app/login/page';
import { authLoadingAtom, userAtom } from '../../app/recoil/atoms/user';

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));
jest.mock('recoil', () => ({
  ...jest.requireActual('recoil'),
  useRecoilValue: jest.fn(),
}));
jest.mock('../../app/login/LoginPageClient', () => ({
  LoginPageClient: ({ initialMessage }: { initialMessage?: string }) => (
    <div>Login form {initialMessage}</div>
  ),
}));

const replace = jest.fn();

const renderLogin = (
  auth: { loading: boolean; user: { id: string } | null },
  message?: string,
) => {
  (useRouter as jest.Mock).mockReturnValue({ replace });
  (useRecoilValue as jest.Mock).mockImplementation((atom) => {
    if (atom === authLoadingAtom) return auth.loading;
    if (atom === userAtom) return auth.user;
    return undefined;
  });
  render(<Login searchParams={{ message }} />);
};

describe('Login page', () => {
  beforeEach(() => replace.mockReset());

  it('sends signed-in users to home without showing the form', async () => {
    renderLogin({ loading: false, user: { id: 'user-1' } });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/home'));
    expect(screen.queryByText(/Login form/)).toBeNull();
  });

  it('shows the form to signed-out visitors', () => {
    renderLogin({ loading: false, user: null });
    expect(screen.getByText(/Login form/)).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it('shows nothing while the session is still loading', () => {
    renderLogin({ loading: true, user: null });
    expect(screen.queryByText(/Login form/)).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('allows explicit sign-in while restoration is still pending', () => {
    (useRouter as jest.Mock).mockReturnValue({ replace });
    (useRecoilValue as jest.Mock).mockImplementation(atom => atom === authLoadingAtom);
    render(<Login searchParams={{ recover: '1' }} />);
    expect(screen.getByText('Login form')).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it('keeps a message readable for signed-in users', () => {
    renderLogin({ loading: false, user: { id: 'user-1' } }, 'reset-email-sent');
    expect(screen.getByText(/reset-email-sent/)).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
});
