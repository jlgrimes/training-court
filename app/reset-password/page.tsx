import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { logAuthError } from "@/utils/auth";
import { ResetPasswordClient } from "./ResetPasswordClient";

export const dynamic = "force-dynamic";

export default async function ResetPassword({
  searchParams,
}: {
  searchParams: { message?: string; code?: string };
}) {
  // Recovery links may land here with the auth code still in the URL;
  // exchange it via the callback route before showing the form.
  // Relative redirect keeps the browser on the host that set the session cookie.
  if (searchParams.code) {
    redirect(`/auth/callback?code=${encodeURIComponent(searchParams.code)}&next=/reset-password`);
  }

  let hasRecoverySession = false;
  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      logAuthError("recovery session lookup", error);
    }
    hasRecoverySession = Boolean(data.user);
  } catch (error) {
    console.error(
      "Supabase auth exception during recovery session lookup:",
      error instanceof Error ? error.message : error,
    );
  }

  if (!hasRecoverySession) {
    redirect("/forgot-password?message=invalid-reset-link");
  }

  return <ResetPasswordClient initialMessage={searchParams?.message} />;
}
