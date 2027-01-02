'use client';

import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { useGT } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { trackEvent } from '@/lib/analytics';
import { createClient } from '@/utils/supabase/client';
import { getSiteUrl, logAuthError } from '@/utils/auth';
import {
  getEmailChangeErrorFromError,
  getEmailChangeOutcome,
  getPasswordCheckErrorFromError,
  getPendingEmail,
  readEmailChangeNotice,
  validateEmailChange,
  type EmailChangeError,
  type EmailChangeInputError,
  type EmailChangeNotice,
} from '@/utils/email-change';

type ErrorState = EmailChangeInputError | EmailChangeError | null;

/**
 * Account → Email: shows the sign-in email and lets the player change it
 * (feedback 923, 930, 937, 955, 1016). The current password is checked first
 * so a borrowed or stolen session cannot move the account to another address.
 */
export function ChangeEmailSection({ user }: { user: User }) {
  const gt = useGT();
  const [authUser, setAuthUser] = useState<User>(user);
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorState>(null);
  const [notice, setNotice] = useState<EmailChangeNotice | null>(null);

  useEffect(() => {
    setNotice(readEmailChangeNotice(window.location.search));
    // The session copy of the user can be stale; ask Auth for the pending address.
    let cancelled = false;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!cancelled && data.user) setAuthUser(data.user);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const currentEmail = authUser.email ?? '';
  const pendingEmail = getPendingEmail(authUser);

  const reset = () => {
    setOpen(false);
    setNewEmail('');
    setConfirmEmail('');
    setPassword('');
    setError(null);
  };

  const requestChange = async (email: string) => {
    const supabase = createClient();
    const { data, error: updateError } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/preferences` },
    );

    if (updateError) {
      logAuthError('email change request', updateError);
      setError(getEmailChangeErrorFromError(updateError));
      return false;
    }

    const outcome = getEmailChangeOutcome(data.user, email);
    if (outcome === 'unchanged' || !data.user) {
      setError({ message: 'failed' });
      return false;
    }

    // The rest of the site hears about it from Supabase's USER_UPDATED event (ClientAuthProvider).
    setAuthUser(data.user);
    if (outcome === 'changed') trackEvent('email_changed');
    setNotice(outcome === 'changed' ? 'done' : null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const inputError = validateEmailChange({ currentEmail, newEmail, confirmEmail, password });
    if (inputError) {
      setError(inputError);
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: passwordError } = await supabase.auth.signInWithPassword({
        email: currentEmail,
        password,
      });
      if (passwordError) {
        setError(getPasswordCheckErrorFromError(passwordError));
        return;
      }

      if (await requestChange(newEmail.trim())) {
        reset();
      }
    } catch (caught) {
      console.error('Email change failed:', caught instanceof Error ? caught.message : caught);
      setError({ message: 'failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingEmail) return;
    setError(null);
    setSubmitting(true);
    try {
      await requestChange(pendingEmail);
    } finally {
      setSubmitting(false);
    }
  };

  const errorText = (value: ErrorState) => {
    const key = typeof value === 'string' ? value : value?.message;
    switch (key) {
      case 'invalid-email':
        return gt('Enter a valid email address.', { $id: 'preferences.account.email.error.invalid' });
      case 'same-email':
        return gt("That's already your email.", { $id: 'preferences.account.email.error.same' });
      case 'emails-do-not-match':
        return gt("The emails don't match.", { $id: 'preferences.account.email.error.mismatch' });
      case 'password-required':
        return gt('Enter your current password.', { $id: 'preferences.account.email.error.passwordRequired' });
      case 'wrong-password':
        return gt('Current password is incorrect.', { $id: 'preferences.account.email.error.wrongPassword' });
      case 'email-taken':
        return gt('That email is already used by another Training Court account.', { $id: 'preferences.account.email.error.taken' });
      case 'cooldown':
        return gt('Please wait {seconds} seconds before trying again.', {
          $id: 'preferences.account.email.error.cooldown',
          seconds: String(typeof value === 'object' && value?.retryAfterSeconds ? value.retryAfterSeconds : 60),
        });
      case 'rate-limited':
        return gt('Too many requests. Please try again later.', { $id: 'preferences.account.email.error.rateLimited' });
      case 'signed-out':
        return gt('Your session expired. Sign in again to change your email.', { $id: 'preferences.account.email.error.signedOut' });
      case 'failed':
        return gt('Could not change your email. Please try again.', { $id: 'preferences.account.email.error.failed' });
      default:
        return null;
    }
  };

  const noticeText = (value: EmailChangeNotice | null) => {
    switch (value) {
      case 'done':
        return gt('Your email address is updated.', { $id: 'preferences.account.email.done' });
      case 'confirm-other':
        return gt('One link confirmed. Open the link we sent to your other email address to finish.', { $id: 'preferences.account.email.confirmOther' });
      case 'link-expired':
        return gt('That email change link expired or was already used. Request a new one below.', { $id: 'preferences.account.email.linkExpired' });
      default:
        return null;
    }
  };

  const message = errorText(error);
  const noticeMessage = noticeText(notice);

  return (
    <div className='flex flex-col gap-3' data-testid='change-email-section'>
      <div className='flex justify-between items-center gap-4'>
        <Label htmlFor={open ? 'change-email-new' : undefined}>
          {gt('Email', { $id: 'preferences.account.email.label' })}
        </Label>
        <div className='flex items-center gap-3 min-w-0'>
          <span className='truncate text-sm' data-testid='current-email'>{currentEmail}</span>
          {!open && (
            <Button type='button' variant='outline' size='sm' onClick={() => { setOpen(true); setNotice(null); }}>
              {gt('Change email', { $id: 'preferences.account.email.change' })}
            </Button>
          )}
        </div>
      </div>

      {noticeMessage && (
        <p className='text-sm text-muted-foreground' role='status'>{noticeMessage}</p>
      )}

      {pendingEmail && (
        <div className='flex flex-col gap-2 rounded-md border p-3' role='status' data-testid='pending-email'>
          <p className='text-sm'>
            {gt('Waiting for confirmation. We sent a link to {email}. Your email changes after you open it; until then, keep signing in with your current email.', {
              $id: 'preferences.account.email.pending',
              email: pendingEmail,
            })}
          </p>
          <div>
            <Button type='button' variant='ghost' size='sm' disabled={submitting} onClick={() => void handleResend()}>
              {gt('Resend link', { $id: 'preferences.account.email.resend' })}
            </Button>
          </div>
        </div>
      )}

      {open && (
        <form className='flex flex-col gap-2' onSubmit={handleSubmit} noValidate>
          <Label htmlFor='change-email-new'>{gt('New email', { $id: 'preferences.account.email.new' })}</Label>
          <Input
            id='change-email-new'
            type='email'
            autoComplete='email'
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            disabled={submitting}
          />
          <Label htmlFor='change-email-confirm'>{gt('Confirm new email', { $id: 'preferences.account.email.confirm' })}</Label>
          <Input
            id='change-email-confirm'
            type='email'
            autoComplete='off'
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            disabled={submitting}
          />
          <Label htmlFor='change-email-password'>{gt('Current password', { $id: 'preferences.account.email.password' })}</Label>
          <Input
            id='change-email-password'
            type='password'
            autoComplete='current-password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
          />
          {message && <p className='text-sm text-destructive' role='alert'>{message}</p>}
          <div className='flex justify-end gap-2'>
            <Button type='button' variant='ghost' onClick={reset} disabled={submitting}>
              {gt('Cancel', { $id: 'preferences.account.email.cancel' })}
            </Button>
            <Button type='submit' disabled={submitting}>
              {submitting
                ? gt('Updating...', { $id: 'preferences.account.email.saving' })
                : gt('Update email', { $id: 'preferences.account.email.save' })}
            </Button>
          </div>
        </form>
      )}

      {!open && message && <p className='text-sm text-destructive' role='alert'>{message}</p>}
    </div>
  );
}
