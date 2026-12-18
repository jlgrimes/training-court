import type { EmailOtpType } from "@supabase/supabase-js";
import { getSafeRedirectPath } from "@/utils/auth";

export const EXPIRED_LINK_PATH = "/forgot-password?error=link_expired";

const MAX_TOKEN_HASH_LENGTH = 2048;

// Keep this list in sync with Supabase's EmailOtpType. Anything else is
// rejected before verifyOtp so a crafted `type` cannot be forwarded.
const EMAIL_OTP_TYPES = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
] as const satisfies readonly EmailOtpType[];

export const isEmailOtpType = (value: unknown): value is EmailOtpType =>
  typeof value === "string" &&
  (EMAIL_OTP_TYPES as readonly string[]).includes(value);

export const firstQueryValue = (
  value: string | string[] | undefined | null,
): string | null => {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
};

export const readTokenHash = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }

  const tokenHash = value.trim();
  if (!tokenHash || tokenHash.length > MAX_TOKEN_HASH_LENGTH) {
    return null;
  }

  return tokenHash;
};

export const confirmFallbackPath = (type: EmailOtpType) =>
  type === "recovery" ? "/reset-password" : "/home";

export const getConfirmNextPath = (next: unknown, type: EmailOtpType) =>
  getSafeRedirectPath(
    typeof next === "string" ? next : null,
    confirmFallbackPath(type),
  );
