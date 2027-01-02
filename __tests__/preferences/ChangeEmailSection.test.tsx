import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from '@supabase/supabase-js';
import { ChangeEmailSection } from '../../components/preferences/ChangeEmailSection';
import { createClient } from '../../utils/supabase/client';
import { trackEvent } from '../../lib/analytics';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (message: string, vars?: Record<string, unknown>) =>
    message.replace(/\{(\w+)\}/g, (_, key) => String(vars?.[key] ?? '')),
}));

jest.mock('../../utils/supabase/client', () => ({
  createClient: jest.fn(),
}));

jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn() }));

jest.mock('../../utils/auth', () => ({
  getSiteUrl: () => 'https://www.trainingcourt.app',
  logAuthError: jest.fn(),
}));

const mockedCreateClient = createClient as jest.MockedFunction<typeof createClient>;

const USER = { id: 'user-1', email: 'player@example.comq' } as User;

type AuthResult = { data: { user: Partial<User> | null }; error: unknown };

function mockAuth({
  current = USER as Partial<User>,
  signIn = { data: {}, error: null } as { data: unknown; error: unknown },
  update = { data: { user: null }, error: null } as AuthResult,
} = {}) {
  const auth = {
    getUser: jest.fn().mockResolvedValue({ data: { user: current }, error: null }),
    signInWithPassword: jest.fn().mockResolvedValue(signIn),
    updateUser: jest.fn().mockResolvedValue(update),
  };
  mockedCreateClient.mockReturnValue({ auth } as unknown as ReturnType<typeof createClient>);
  return auth;
}

async function renderSection() {
  render(<ChangeEmailSection user={USER} />);
  await act(async () => {});
}

async function fillAndSubmit(newEmail: string, confirmEmail = newEmail, password = 'hunter22') {
  fireEvent.click(screen.getByRole('button', { name: 'Change email' }));
  fireEvent.change(screen.getByLabelText('New email'), { target: { value: newEmail } });
  fireEvent.change(screen.getByLabelText('Confirm new email'), { target: { value: confirmEmail } });
  fireEvent.change(screen.getByLabelText('Current password'), { target: { value: password } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
  });
}

describe('ChangeEmailSection', () => {
  beforeEach(() => {
    mockedCreateClient.mockReset();
    jest.mocked(trackEvent).mockClear();
    window.history.replaceState(null, '', '/preferences');
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    (console.error as jest.Mock).mockRestore?.();
  });

  it('shows the sign-in email in account settings', async () => {
    mockAuth();
    await renderSection();
    expect(screen.getByTestId('current-email').textContent).toBe('player@example.comq');
  });

  it('checks the current password, then asks Supabase to change the email', async () => {
    const auth = mockAuth({
      update: { data: { user: { ...USER, email: 'player@example.com', new_email: undefined } }, error: null },
    });
    await renderSection();
    await fillAndSubmit(' player@example.com ');

    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'player@example.comq', password: 'hunter22' });
    expect(auth.updateUser).toHaveBeenCalledWith(
      { email: 'player@example.com' },
      { emailRedirectTo: 'https://www.trainingcourt.app/auth/callback?next=/preferences' },
    );
    // "Confirm email" off: Supabase applied it at once.
    expect(await screen.findByText('Your email address is updated.')).toBeTruthy();
    expect(screen.getByTestId('current-email').textContent).toBe('player@example.com');
    expect(screen.queryByLabelText('New email')).toBeNull();
    expect(jest.mocked(trackEvent).mock.calls).toEqual([['email_changed']]);
  });

  it('shows a pending state when Supabase sent a confirmation link', async () => {
    const auth = mockAuth({
      update: { data: { user: { ...USER, new_email: 'player@example.com' } }, error: null },
    });
    await renderSection();
    await fillAndSubmit('player@example.com');

    expect(
      await screen.findByText(
        'Waiting for confirmation. We sent a link to player@example.com. Your email changes after you open it; until then, keep signing in with your current email.',
      ),
    ).toBeTruthy();
    expect(screen.getByTestId('current-email').textContent).toBe('player@example.comq');

    // Nothing has changed yet, so nothing is counted.
    expect(trackEvent).not.toHaveBeenCalled();

    // Resend re-requests the same address.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Resend link' }));
    });
    expect(auth.updateUser).toHaveBeenCalledTimes(2);
    expect(auth.updateUser.mock.calls[1][0]).toEqual({ email: 'player@example.com' });
  });

  it('shows a pending change saved earlier, read fresh from Supabase Auth', async () => {
    mockAuth({ current: { ...USER, new_email: 'later@example.com' } });
    await renderSection();
    expect(screen.getByTestId('pending-email').textContent).toContain('later@example.com');
  });

  it('explains an address already used by another account', async () => {
    mockAuth({
      update: {
        data: { user: null },
        error: { code: 'email_exists', status: 422, message: 'A user with this email address has already been registered' },
      },
    });
    await renderSection();
    await fillAndSubmit('taken@example.com');

    expect(screen.getByRole('alert').textContent).toBe('That email is already used by another Training Court account.');
    expect(screen.getByLabelText('New email')).toBeTruthy();
  });

  it('stops on a wrong current password without requesting the change', async () => {
    const auth = mockAuth({
      signIn: { data: {}, error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' } },
    });
    await renderSection();
    await fillAndSubmit('player@example.com');

    expect(screen.getByRole('alert').textContent).toBe('Current password is incorrect.');
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('catches a mistyped confirmation before calling Supabase', async () => {
    const auth = mockAuth();
    await renderSection();
    await fillAndSubmit('player@example.com', 'player@example.con');

    expect(screen.getByRole('alert').textContent).toBe("The emails don't match.");
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('shows the notice from an email change link', async () => {
    mockAuth();
    window.history.replaceState(null, '', '/preferences?email_change=confirm-other');
    await renderSection();
    await waitFor(() =>
      expect(
        screen.getByText('One link confirmed. Open the link we sent to your other email address to finish.'),
      ).toBeTruthy(),
    );
  });
});
