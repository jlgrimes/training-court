import type { User } from "@supabase/supabase-js";

/**
 * Change-email flow helpers (feedback 923, 930, 937, 955, 1016).
 *
 * supabase.auth.updateUser({ email }) behaves differently per project setting:
 * - "Confirm email" OFF (mailer autoconfirm): the address changes at once and
 *   no email is sent. The returned user already has the new `email`.
 * - "Confirm email" ON: Supabase emails a confirmation link (to the new address,
 *   and also to the current one when "Secure email change" is ON). The returned
 *   user keeps the old `email` and carries the requested one in `new_email`.
 * The UI reads the outcome from the returned user, so it is right in both modes.
 */

export type EmailChangeInputError =
  | "invalid-email"
  | "same-email"
  | "emails-do-not-match"
  | "password-required";

export type EmailChangeErrorKey =
  | "email-taken"
  | "invalid-email"
  | "wrong-password"
  | "cooldown"
  | "rate-limited"
  | "signed-out"
  | "failed";

export type EmailChangeError = {
  message: EmailChangeErrorKey;
  retryAfterSeconds?: number;
};

export type EmailChangeOutcome = "changed" | "pending" | "unchanged";

/** Email change links land on /preferences?email_change=<notice> (see utils/auth-confirm.ts). */
export type EmailChangeNotice = "done" | "confirm-other" | "link-expired";

export {
  EMAIL_CHANGE_CONFIRM_OTHER_PATH,
  EMAIL_CHANGE_DONE_PATH,
  EMAIL_CHANGE_EXPIRED_PATH,
} from "@/utils/auth-confirm";

type AuthErrorLike = {
  code?: string | null;
  message?: string | null;
  status?: number | null;
  name?: string | null;
};

// Same shape Supabase Auth accepts; the server stays the source of truth.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (value: string | null | undefined) =>
  (value ?? "").trim().toLowerCase();

export function validateEmailChange(input: {
  currentEmail: string | null | undefined;
  newEmail: string;
  confirmEmail: string;
  password: string;
}): EmailChangeInputError | null {
  const next = normalizeEmail(input.newEmail);

  if (!EMAIL_PATTERN.test(next)) {
    return "invalid-email";
  }

  if (next === normalizeEmail(input.currentEmail)) {
    return "same-email";
  }

  if (next !== normalizeEmail(input.confirmEmail)) {
    return "emails-do-not-match";
  }

  if (!input.password) {
    return "password-required";
  }

  return null;
}

const COOLDOWN_PATTERN = /after (\d+) seconds?/i;

export function getEmailChangeErrorFromError(
  error: AuthErrorLike,
): EmailChangeError {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  const status = error.status ?? undefined;

  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    message.includes("already been registered") ||
    message.includes("already registered")
  ) {
    return { message: "email-taken" };
  }

  if (
    code === "email_address_invalid" ||
    code === "validation_failed" ||
    message.includes("unable to validate email") ||
    message.includes("invalid format")
  ) {
    return { message: "invalid-email" };
  }

  const cooldown = message.match(COOLDOWN_PATTERN);
  if (cooldown) {
    return { message: "cooldown", retryAfterSeconds: Number(cooldown[1]) };
  }

  if (
    status === 429 ||
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit")
  ) {
    return { message: "rate-limited" };
  }

  if (
    code === "session_not_found" ||
    code === "no_authorization" ||
    error.name === "AuthSessionMissingError" ||
    message.includes("auth session missing")
  ) {
    return { message: "signed-out" };
  }

  return { message: "failed" };
}

/** Maps the password re-check (signInWithPassword) failure. */
export function getPasswordCheckErrorFromError(
  error: AuthErrorLike,
): EmailChangeError {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials")
  ) {
    return { message: "wrong-password" };
  }

  return getEmailChangeErrorFromError(error);
}

/** What updateUser({ email }) did, read from the user it returned. */
export function getEmailChangeOutcome(
  user: Pick<User, "email" | "new_email"> | null | undefined,
  requestedEmail: string,
): EmailChangeOutcome {
  const requested = normalizeEmail(requestedEmail);

  if (user && normalizeEmail(user.email) === requested) {
    return "changed";
  }

  if (user && normalizeEmail(user.new_email) === requested) {
    return "pending";
  }

  return "unchanged";
}

/** The address still waiting for confirmation, if any. */
export const getPendingEmail = (
  user: Pick<User, "email" | "new_email"> | null | undefined,
) => {
  const pending = user?.new_email?.trim();
  if (!pending || normalizeEmail(pending) === normalizeEmail(user?.email)) {
    return null;
  }
  return pending;
};

export function readEmailChangeNotice(
  search: string | null | undefined,
): EmailChangeNotice | null {
  if (!search) return null;
  const value = new URLSearchParams(search).get("email_change");
  return value === "done" || value === "confirm-other" || value === "link-expired"
    ? value
    : null;
}
