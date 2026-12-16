import { createClient } from "@/utils/supabase/server";
import {
  getAuthRedirectBaseUrl,
  getSafeRedirectPath,
  logAuthError,
} from "@/utils/auth";
import { NextResponse } from "next/server";

const EXPIRED_LINK_PATH = "/forgot-password?error=link_expired";

export async function GET(request: Request) {
  // The `/auth/callback` route is required for the server-side auth flow implemented
  // by the SSR package. It exchanges an auth code for the user's session.
  // https://supabase.com/docs/guides/auth/server-side/nextjs
  const requestUrl = new URL(request.url);
  const baseUrl = getAuthRedirectBaseUrl(requestUrl);
  const code = requestUrl.searchParams.get("code");
  const next = getSafeRedirectPath(requestUrl.searchParams.get("next"));
  const linkError =
    requestUrl.searchParams.get("error_code") ||
    requestUrl.searchParams.get("error");

  const expiredLinkRedirect = () =>
    NextResponse.redirect(`${baseUrl}${EXPIRED_LINK_PATH}`);

  // Supabase sends users back with error params when a link is expired,
  // already used, or otherwise invalid.
  if (linkError) {
    console.error("Supabase auth error returned to authorization callback:", {
      error: requestUrl.searchParams.get("error"),
      code: requestUrl.searchParams.get("error_code"),
    });
    return expiredLinkRedirect();
  }

  if (code) {
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        logAuthError("authorization code exchange", error);
        return expiredLinkRedirect();
      }
    } catch (error) {
      // e.g. PKCE code verifier missing because the link was opened in a
      // different browser or device. Never surface this as a 500.
      console.error(
        "Supabase auth exception during authorization code exchange:",
        error instanceof Error ? error.message : error,
      );
      return expiredLinkRedirect();
    }
  }

  return NextResponse.redirect(`${baseUrl}${next}`);
}
