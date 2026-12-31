'use client';

import { withDeadline } from '@/lib/with-deadline';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { track } from '@vercel/analytics';
import { createClient } from '@/utils/supabase/client';
import { trackEvent } from '@/lib/analytics';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { getSiteUrl, logAuthError } from '@/utils/auth';
import {
  AUTH_SUCCESS_MESSAGES,
  getResendConfirmationMessageFromError,
  getSignInMessageFromError,
  getSignUpResultMessage,
  shouldOfferResendConfirmation,
} from '@/utils/auth-errors';
import { AuthLogo } from '@/components/auth/AuthLogo';
import { AuthMessage } from '@/components/general-translation/AuthMessage';
import { TranslatedText } from '@/components/general-translation/TranslatedText';

export function LoginPageClient({ initialMessage }: { initialMessage?: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState(initialMessage);
  const [pending, setPending] = useState<'sign-in' | 'sign-up' | 'resend' | null>(null);
  const [lastEmail, setLastEmail] = useState('');

  const confirmationRedirectTo = `${getSiteUrl()}/auth/callback`;

  const readForm = (form: HTMLFormElement) => {
    const formData = new FormData(form);
    return {
      email: String(formData.get('email') ?? '').trim(),
      password: String(formData.get('password') ?? ''),
    };
  };

  async function request<T>(run: () => Promise<T>) {
    try {
      return await withDeadline(20000, run);
    } catch {
      setMessage('authentication-failed');
      setPending(null);
      return null;
    }
  }

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPending('sign-in');
    setMessage(undefined);

    const { email, password } = readForm(e.currentTarget);
    setLastEmail(email);
    const result = await request(() => createClient().auth.signInWithPassword({ email, password }));
    if (!result) return;
    const { data, error } = result;

    if (error) {
      logAuthError('password sign-in', error);
      setMessage(getSignInMessageFromError(error));
      setPending(null);
      return;
    }

    track('User logged in');
    trackEvent('sign_in_completed', { userId: data?.user?.id });
    router.push('/home');
  };

  const handleSignUp = async (form: HTMLFormElement) => {
    if (!form.reportValidity()) {
      return;
    }

    setPending('sign-up');
    setMessage(undefined);

    const { email, password } = readForm(form);
    setLastEmail(email);
    const result = await request(() => createClient().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: confirmationRedirectTo,
      },
    }));
    if (!result) return;
    const { data, error } = result;

    if (error) {
      logAuthError('email sign-up', error);
    }

    const resultMessage = getSignUpResultMessage({
      error,
      session: data?.session ?? null,
      user: data?.user ?? null,
    });

    if (resultMessage === 'signed-in' || resultMessage === 'confirmation-email-sent') {
      trackEvent('account_created', { userId: data?.user?.id });
    }

    if (resultMessage === 'signed-in') {
      trackEvent('sign_in_completed', { userId: data?.user?.id });
      router.push('/home');
      return;
    }

    setMessage(resultMessage);
    setPending(null);
  };

  const handleResendConfirmation = async () => {
    const email = lastEmail || (formRef.current ? readForm(formRef.current).email : '');
    if (!email) {
      setMessage('confirmation-resend-failed');
      return;
    }

    setPending('resend');
    setLastEmail(email);
    const result = await request(() => createClient().auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: confirmationRedirectTo,
      },
    }));
    if (!result) return;
    const { error } = result;

    if (error) {
      logAuthError('resend confirmation email', error);
    }

    setMessage(getResendConfirmationMessageFromError(error));
    setPending(null);
  };

  return (
    <div className="flex-1 flex flex-col mx-auto w-full px-8 py-16 sm:max-w-md justify-center gap-2">
      <AuthLogo />
      <form
        ref={formRef}
        className="flex-1 flex flex-col w-full justify-center gap-2 text-foreground"
        onSubmit={handleSignIn}
      >
        <Label className="text-md" htmlFor="email">
          <TranslatedText id="auth.email">Email</TranslatedText>
        </Label>
        <Input
          id="email"
          className="rounded-md px-4 py-2 bg-inherit border mb-6"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="you@example.com"
          required
        />
        <Label className="text-md" htmlFor="password">
          <TranslatedText id="auth.password">Password</TranslatedText>
        </Label>
        <Input
          id="password"
          className="rounded-md px-4 py-2 bg-inherit border mb-6"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
        />
        <Button type="submit" disabled={pending !== null}>
          {pending === 'sign-in'
            ? <TranslatedText id="auth.signingIn">Signing In...</TranslatedText>
            : <TranslatedText id="auth.signIn">Sign In</TranslatedText>}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={pending !== null}
          onClick={(e) => handleSignUp(e.currentTarget.form as HTMLFormElement)}
        >
          {pending === 'sign-up'
            ? <TranslatedText id="auth.signingUp">Signing Up...</TranslatedText>
            : <TranslatedText id="auth.signUp">Sign Up</TranslatedText>}
        </Button>

        <p className="mt-4 text-sm text-center">
          <TranslatedText id="auth.forgotPasswordPrompt">Forgot your password?</TranslatedText>{" "}
          <Link href="/forgot-password" className="text-blue-500 underline">
            <TranslatedText id="auth.resetPassword">Reset Password</TranslatedText>
          </Link>
        </p>
      </form>
      {message && (
        <p
          className={
            AUTH_SUCCESS_MESSAGES.has(message)
              ? "text-center text-sm"
              : "text-center text-sm text-red-500"
          }
        >
          <AuthMessage message={message} />
        </p>
      )}
      {shouldOfferResendConfirmation(message) && (
        <Button
          type="button"
          variant="outline"
          disabled={pending !== null}
          onClick={handleResendConfirmation}
        >
          {pending === 'resend'
            ? <TranslatedText id="auth.resendingConfirmation">Sending confirmation email...</TranslatedText>
            : <TranslatedText id="auth.resendConfirmation">Resend confirmation email</TranslatedText>}
        </Button>
      )}
      <p className="mt-4 text-xs text-center text-muted-foreground">
        <Link href="/privacy" className="underline">Privacy Policy</Link>{" · "}
        <Link href="/support" className="underline">Support</Link>
      </p>
    </div>
  );
}
