import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  getAuthRedirectBaseUrl,
  getSafeRedirectPath,
  logAuthError,
} from "@/utils/auth";
import { createClient } from "@/utils/supabase/server";

const EXPIRED_LINK_PATH = "/forgot-password?error=link_expired";

// Recovery email template link (works on any device, no PKCE cookie needed):
// {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const baseUrl = getAuthRedirectBaseUrl(requestUrl);
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const next = getSafeRedirectPath(
    requestUrl.searchParams.get("next"),
    "/reset-password",
  );
  const linkError =
    requestUrl.searchParams.get("error_code") ||
    requestUrl.searchParams.get("error");

  const expiredLinkRedirect = () =>
    NextResponse.redirect(`${baseUrl}${EXPIRED_LINK_PATH}`);

  if (linkError) {
    console.error("Supabase auth error returned to email confirmation:", {
      error: requestUrl.searchParams.get("error"),
      code: requestUrl.searchParams.get("error_code"),
    });
    return expiredLinkRedirect();
  }

  if (tokenHash && type) {
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });

      if (!error) {
        return NextResponse.redirect(`${baseUrl}${next}`);
      }

      logAuthError("email token verification", error);
    } catch (error) {
      console.error(
        "Supabase auth exception during email token verification:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  return expiredLinkRedirect();
}
