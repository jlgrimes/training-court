import { NextResponse } from "next/server";
import {
  getAuthRedirectBaseUrl,
  getAuthRequestUrl,
  logAuthError,
} from "@/utils/auth";
import {
  EMAIL_CHANGE_CONFIRM_OTHER_PATH,
  EXPIRED_LINK_PATH,
  expiredLinkPath,
  getConfirmNextPath,
  isEmailOtpType,
  readTokenHash,
} from "@/utils/auth-confirm";
import { createClient } from "@/utils/supabase/server";

// Redeem the email token only after the person clicks Continue on
// /auth/confirm. A prefetch or scanner GET never reaches this handler.

const redirectTo = (baseUrl: string, path: string) => {
  const response = NextResponse.redirect(`${baseUrl}${path}`, 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
};

const hasActiveSession = async (
  supabase: ReturnType<typeof createClient>,
) => {
  try {
    const { data } = await supabase.auth.getUser();
    return Boolean(data.user);
  } catch (error) {
    console.error(
      "Supabase auth exception while checking an existing recovery session:",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
};

export async function POST(request: Request) {
  const requestUrl = getAuthRequestUrl(request);
  const baseUrl = getAuthRedirectBaseUrl(requestUrl);
  const expiredLinkRedirect = () => redirectTo(baseUrl, EXPIRED_LINK_PATH);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    console.error(
      "Supabase auth confirmation form could not be read:",
      error instanceof Error ? error.message : error,
    );
    return expiredLinkRedirect();
  }

  const tokenHash = readTokenHash(formData.get("token_hash"));
  const type = formData.get("type");

  if (!tokenHash || !isEmailOtpType(type)) {
    return expiredLinkRedirect();
  }

  const failedLinkRedirect = () => redirectTo(baseUrl, expiredLinkPath(type));

  const next = getConfirmNextPath(formData.get("next"), type);
  // Create the redirect first and let verifyOtp write the session cookies
  // onto it. Recovery emits PASSWORD_RECOVERY; @supabase/ssr persists that
  // event only from 0.5.2 onward. Reuse this same response if a repeat
  // recovery submit finds the session from the earlier successful verify.
  const success = redirectTo(baseUrl, next);

  try {
    const supabase = createClient(success);
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (!error) {
      // With "Secure email change" on, the first of the two links (old or
      // new address) is accepted without a session; the other is still due.
      if (type === "email_change" && data && !data.session) {
        success.headers.set("Location", `${baseUrl}${EMAIL_CHANGE_CONFIRM_OTHER_PATH}`);
      }
      return success;
    }

    logAuthError("email token verification", error);

    if (type === "recovery" && (await hasActiveSession(supabase))) {
      success.headers.set("Location", `${baseUrl}/reset-password`);
      return success;
    }
  } catch (error) {
    console.error(
      "Supabase auth exception during email token verification:",
      error instanceof Error ? error.message : error,
    );

    try {
      if (type === "recovery" && (await hasActiveSession(createClient(success)))) {
        success.headers.set("Location", `${baseUrl}/reset-password`);
        return success;
      }
    } catch (sessionError) {
      console.error(
        "Supabase auth exception while checking an existing recovery session:",
        sessionError instanceof Error ? sessionError.message : sessionError,
      );
    }
  }

  return failedLinkRedirect();
}
