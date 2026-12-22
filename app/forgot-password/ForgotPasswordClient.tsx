'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { getSiteUrl, logAuthError } from '@/utils/auth';
import { getResetEmailErrorFromError } from '@/utils/auth-errors';
import { AuthLogo } from '@/components/auth/AuthLogo';
import { AuthMessage } from '@/components/general-translation/AuthMessage';
import { TranslatedText } from '@/components/general-translation/TranslatedText';

export function ForgotPasswordClient({ initialMessage }: { initialMessage?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState(initialMessage);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<number | undefined>();
  const [pending, setPending] = useState(false);
  // Seconds left on the per-address cooldown; the submit button stays disabled meanwhile.
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (cooldown > 0) return;
    setPending(true);
    setMessage(undefined);
    setRetryAfterSeconds(undefined);

    const email = new FormData(e.currentTarget).get('email') as string;
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getSiteUrl()}/auth/callback?next=/reset-password`,
    });

    if (error) {
      logAuthError('password reset email request', error);
      const result = getResetEmailErrorFromError(error);
      setMessage(result.message);
      setRetryAfterSeconds(result.retryAfterSeconds);
      if (result.message === 'reset-email-cooldown') {
        setCooldown(Math.max(1, Math.ceil(result.retryAfterSeconds ?? 60)));
      }
      setPending(false);
      return;
    }

    router.push('/login?message=reset-email-sent');
  };

  return (
    <div className="flex flex-col mx-auto w-full px-8 py-16 sm:max-w-md">
      <AuthLogo />
      <form className="flex-1 flex flex-col w-full justify-center gap-2 mt-6" onSubmit={handleResetPassword}>
        <Label className="text-md" htmlFor="email">
          <TranslatedText id="auth.forgotPassword">Forgot Password?</TranslatedText>
        </Label>
        <Input
          className="rounded-md px-4 py-2 bg-inherit border mb-6"
          name="email"
          placeholder="Enter your email"
          required
        />
        <Button type="submit" disabled={pending || cooldown > 0}>
          {pending
            ? <TranslatedText id="auth.sendingResetEmail">Sending Reset Email...</TranslatedText>
            : <TranslatedText id="auth.resetPassword">Reset Password</TranslatedText>}
        </Button>
      </form>
      {message && (
        <p className="text-center">
          <AuthMessage message={message} retryAfterSeconds={retryAfterSeconds} />
        </p>
      )}
      <p className="mt-4 text-sm text-center">
        <Link href="/login" className=" underline">
          <TranslatedText id="auth.returnToLogin">Return to login page</TranslatedText>
        </Link>
      </p>
    </div>
  );
}
