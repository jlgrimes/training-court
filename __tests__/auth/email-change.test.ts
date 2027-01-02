import {
  getEmailChangeErrorFromError,
  getEmailChangeOutcome,
  getPasswordCheckErrorFromError,
  getPendingEmail,
  readEmailChangeNotice,
  validateEmailChange,
} from '../../utils/email-change';
import {
  confirmFallbackPath,
  expiredLinkPath,
  EXPIRED_LINK_PATH,
} from '../../utils/auth-confirm';

describe('validateEmailChange', () => {
  const base = {
    currentEmail: 'Player@Example.com',
    newEmail: 'player@example.net',
    confirmEmail: 'player@example.net',
    password: 'hunter22',
  };

  it('accepts a different, confirmed address with a password', () => {
    expect(validateEmailChange(base)).toBeNull();
  });

  it('compares addresses without case or surrounding spaces', () => {
    expect(
      validateEmailChange({ ...base, newEmail: '  PLAYER@example.NET ', confirmEmail: 'player@EXAMPLE.net' }),
    ).toBeNull();
    expect(validateEmailChange({ ...base, newEmail: ' player@example.com ', confirmEmail: 'player@example.com' })).toBe('same-email');
  });

  it('catches the typo cases players reported (feedback 923, 937)', () => {
    expect(validateEmailChange({ ...base, newEmail: 'player@example', confirmEmail: 'player@example' })).toBe('invalid-email');
    expect(validateEmailChange({ ...base, newEmail: 'player@example.net', confirmEmail: 'player@example.netq' })).toBe('emails-do-not-match');
  });

  it('requires the current password', () => {
    expect(validateEmailChange({ ...base, password: '' })).toBe('password-required');
  });
});

describe('getEmailChangeErrorFromError', () => {
  it('maps an address that belongs to another account', () => {
    expect(
      getEmailChangeErrorFromError({
        code: 'email_exists',
        status: 422,
        message: 'A user with this email address has already been registered',
      }),
    ).toEqual({ message: 'email-taken' });
    expect(
      getEmailChangeErrorFromError({ message: 'A user with this email address has already been registered' }),
    ).toEqual({ message: 'email-taken' });
  });

  it('maps invalid addresses, cooldowns, rate limits and lost sessions', () => {
    expect(getEmailChangeErrorFromError({ code: 'email_address_invalid', status: 400, message: 'Email address "x@y" is invalid' })).toEqual({ message: 'invalid-email' });
    expect(
      getEmailChangeErrorFromError({ status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 42 seconds.' }),
    ).toEqual({ message: 'cooldown', retryAfterSeconds: 42 });
    expect(getEmailChangeErrorFromError({ status: 429, message: 'email rate limit exceeded' })).toEqual({ message: 'rate-limited' });
    expect(getEmailChangeErrorFromError({ name: 'AuthSessionMissingError', message: 'Auth session missing!' })).toEqual({ message: 'signed-out' });
    expect(getEmailChangeErrorFromError({ status: 500, message: 'Error sending email change email' })).toEqual({ message: 'failed' });
  });

  it('maps a wrong current password', () => {
    expect(getPasswordCheckErrorFromError({ code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' })).toEqual({ message: 'wrong-password' });
    expect(getPasswordCheckErrorFromError({ status: 429, message: 'Request rate limit reached' })).toEqual({ message: 'rate-limited' });
  });
});

describe('getEmailChangeOutcome', () => {
  it('is "changed" when Supabase applied it at once (Confirm email off)', () => {
    expect(getEmailChangeOutcome({ email: 'new@example.com', new_email: undefined }, 'New@Example.com')).toBe('changed');
  });

  it('is "pending" when Supabase sent a confirmation link (Confirm email on)', () => {
    expect(getEmailChangeOutcome({ email: 'old@example.com', new_email: 'new@example.com' }, 'new@example.com')).toBe('pending');
  });

  it('is "unchanged" otherwise', () => {
    expect(getEmailChangeOutcome({ email: 'old@example.com', new_email: undefined }, 'new@example.com')).toBe('unchanged');
    expect(getEmailChangeOutcome(null, 'new@example.com')).toBe('unchanged');
  });
});

describe('getPendingEmail', () => {
  it('returns the address waiting for confirmation', () => {
    expect(getPendingEmail({ email: 'old@example.com', new_email: 'new@example.com' })).toBe('new@example.com');
    expect(getPendingEmail({ email: 'old@example.com', new_email: '' })).toBeNull();
    expect(getPendingEmail({ email: 'old@example.com', new_email: 'OLD@example.com' })).toBeNull();
    expect(getPendingEmail(undefined)).toBeNull();
  });
});

describe('readEmailChangeNotice', () => {
  it('reads only known notices', () => {
    expect(readEmailChangeNotice('?email_change=done')).toBe('done');
    expect(readEmailChangeNotice('?tab=x&email_change=confirm-other')).toBe('confirm-other');
    expect(readEmailChangeNotice('?email_change=link-expired')).toBe('link-expired');
    expect(readEmailChangeNotice('?email_change=<script>')).toBeNull();
    expect(readEmailChangeNotice('')).toBeNull();
  });
});

describe('email change confirmation links', () => {
  it('land on Preferences, not the password reset page', () => {
    expect(confirmFallbackPath('email_change')).toBe('/preferences?email_change=done');
    expect(expiredLinkPath('email_change')).toBe('/preferences?email_change=link-expired');
    expect(expiredLinkPath('recovery')).toBe(EXPIRED_LINK_PATH);
    expect(expiredLinkPath(null)).toBe(EXPIRED_LINK_PATH);
  });
});
