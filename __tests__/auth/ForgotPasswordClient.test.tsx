import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { ForgotPasswordClient } from '../../app/forgot-password/ForgotPasswordClient';
import { createClient } from '../../utils/supabase/client';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (message: string, vars?: Record<string, unknown>) =>
    message.replace(/\{(\w+)\}/g, (_, key) => String(vars?.[key] ?? '')),
}));

jest.mock('../../utils/supabase/client', () => ({
  createClient: jest.fn(),
}));

jest.mock('../../utils/auth', () => ({
  getSiteUrl: () => 'http://localhost:3000',
  logAuthError: jest.fn(),
}));

const mockPush = jest.fn();
const mockedUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;
const mockedCreateClient = createClient as jest.MockedFunction<typeof createClient>;

function mockReset(result: { error: unknown }) {
  const resetPasswordForEmail = jest.fn().mockResolvedValue(result);
  mockedCreateClient.mockReturnValue({
    auth: { resetPasswordForEmail },
  } as unknown as ReturnType<typeof createClient>);
  return resetPasswordForEmail;
}

async function submit(email = 'player@example.com') {
  fireEvent.change(screen.getByPlaceholderText('Enter your email'), {
    target: { value: email },
  });
  await act(async () => {
    fireEvent.submit(screen.getByRole('button', { name: 'Reset Password' }).closest('form')!);
  });
}

describe('ForgotPasswordClient', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockedCreateClient.mockReset();
    mockedUseRouter.mockReturnValue({
      push: mockPush,
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
    });
  });

  it('explains the per-address cooldown with the seconds to wait', async () => {
    mockReset({
      error: {
        status: 429,
        code: 'over_email_send_rate_limit',
        message: 'For security purposes, you can only request this after 37 seconds.',
      },
    });

    render(<ForgotPasswordClient />);
    await submit();

    expect(
      await screen.findByText(/Please wait about 37 seconds before trying again\. A reset email may already be on its way/),
    ).toBeTruthy();
    expect(screen.queryByText('Failed to send reset email.')).toBeNull();
  });

  it('disables the submit button during the cooldown and re-enables it afterwards', async () => {
    jest.useFakeTimers();
    try {
      mockReset({
        error: {
          status: 429,
          code: 'over_email_send_rate_limit',
          message: 'For security purposes, you can only request this after 3 seconds.',
        },
      });

      render(<ForgotPasswordClient />);
      await submit();

      const button = screen.getByRole('button', { name: 'Reset Password' }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);

      for (let i = 0; i < 3; i++) {
        act(() => {
          jest.advanceTimersByTime(1000);
        });
      }
      expect(button.disabled).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('says to try again later when the hourly email cap is hit', async () => {
    mockReset({
      error: {
        status: 429,
        code: 'over_email_send_rate_limit',
        message: 'email rate limit exceeded',
      },
    });

    render(<ForgotPasswordClient />);
    await submit();

    expect(
      await screen.findByText('Too many reset requests right now. Please try again later.'),
    ).toBeTruthy();
  });

  it('says the email is invalid for a badly formatted address', async () => {
    mockReset({
      error: {
        status: 400,
        code: 'validation_failed',
        message: 'Unable to validate email address: invalid format',
      },
    });

    render(<ForgotPasswordClient />);
    await submit('not-an-email');

    expect(await screen.findByText('Please enter a valid email address.')).toBeTruthy();
  });

  it('keeps the generic message for unexpected failures', async () => {
    mockReset({
      error: { status: 500, message: 'Error sending recovery email' },
    });

    render(<ForgotPasswordClient />);
    await submit();

    expect(await screen.findByText('Failed to send reset email.')).toBeTruthy();
  });

  it('goes to login with a success message when the email is sent', async () => {
    const resetPasswordForEmail = mockReset({ error: null });

    render(<ForgotPasswordClient />);
    await submit();

    expect(resetPasswordForEmail).toHaveBeenCalledWith('player@example.com', {
      redirectTo: 'http://localhost:3000/auth/callback?next=/reset-password',
    });
    expect(mockPush).toHaveBeenCalledWith('/login?message=reset-email-sent');
  });

  it('still shows the expired-link note passed in from the reset routes', () => {
    mockReset({ error: null });
    render(<ForgotPasswordClient initialMessage="link-expired" />);
    expect(screen.getByText(/This link is invalid or has expired/)).toBeTruthy();
  });
});
