import type { Metadata } from "next";
import type { EmailOtpType } from "@supabase/supabase-js";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TranslatedText } from "@/components/general-translation/TranslatedText";
import { getAuthRedirectBaseUrl, getAuthRequestUrlFromHeaders } from "@/utils/auth";
import {
  expiredLinkPath,
  firstQueryValue,
  getConfirmNextPath,
  isEmailOtpType,
  readTokenHash,
} from "@/utils/auth-confirm";

// Email clients and security scanners prefetch links with GET. token_hash is
// single-use, so this page must not call verifyOtp. Continue posts to
// /auth/confirm/verify, which redeems the token once.
export const dynamic = "force-dynamic";

type ConfirmSearchParams = {
  token_hash?: string | string[];
  type?: string | string[];
  next?: string | string[];
  error?: string | string[];
  error_code?: string | string[];
};

const confirmTitle = (type: EmailOtpType) => {
  switch (type) {
    case "recovery":
      return "Reset your password";
    case "magiclink":
      return "Sign in to Training Court";
    case "invite":
      return "Accept your invite";
    case "email_change":
      return "Confirm your new email";
    case "signup":
    case "email":
      return "Confirm your email";
  }
};

export function generateMetadata({
  searchParams,
}: {
  searchParams: ConfirmSearchParams;
}): Metadata {
  const type = firstQueryValue(searchParams.type);

  return {
    title: isEmailOtpType(type) ? confirmTitle(type) : "Confirm",
    robots: { index: false, follow: false },
  };
}

const redirectToExpiredLink = (type: string | null): never => {
  let requestUrl: URL;
  try {
    requestUrl = getAuthRequestUrlFromHeaders(headers(), "/auth/confirm");
  } catch {
    requestUrl = new URL("https://www.trainingcourt.app/auth/confirm");
  }

  redirect(
    `${getAuthRedirectBaseUrl(requestUrl)}${expiredLinkPath(isEmailOtpType(type) ? type : null)}`,
  );
};

function ConfirmCopy({ type }: { type: EmailOtpType }) {
  switch (type) {
    case "recovery":
      return (
        <>
          <h1 className="text-xl font-semibold">
            <TranslatedText id="auth.confirm.recovery.title">
              Reset your password
            </TranslatedText>
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            <TranslatedText id="auth.confirm.recovery.description">
              Click below to choose a new password.
            </TranslatedText>
          </p>
        </>
      );
    case "magiclink":
      return (
        <>
          <h1 className="text-xl font-semibold">
            <TranslatedText id="auth.confirm.magiclink.title">
              Sign in to Training Court
            </TranslatedText>
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            <TranslatedText id="auth.confirm.magiclink.description">
              Click below to finish signing in.
            </TranslatedText>
          </p>
        </>
      );
    case "invite":
      return (
        <>
          <h1 className="text-xl font-semibold">
            <TranslatedText id="auth.confirm.invite.title">
              Accept your invite
            </TranslatedText>
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            <TranslatedText id="auth.confirm.invite.description">
              Click below to join Training Court.
            </TranslatedText>
          </p>
        </>
      );
    case "email_change":
      return (
        <>
          <h1 className="text-xl font-semibold">
            <TranslatedText id="auth.confirm.emailChange.title">
              Confirm your new email
            </TranslatedText>
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            <TranslatedText id="auth.confirm.emailChange.description">
              Click below to finish updating your email.
            </TranslatedText>
          </p>
        </>
      );
    case "signup":
    case "email":
      return (
        <>
          <h1 className="text-xl font-semibold">
            <TranslatedText id="auth.confirm.signup.title">
              Confirm your email
            </TranslatedText>
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            <TranslatedText id="auth.confirm.signup.description">
              Click below to finish creating your account.
            </TranslatedText>
          </p>
        </>
      );
  }
}

export default function ConfirmPage({
  searchParams,
}: {
  searchParams: ConfirmSearchParams;
}) {
  const linkError = firstQueryValue(searchParams.error);
  const linkErrorCode = firstQueryValue(searchParams.error_code);
  const type = firstQueryValue(searchParams.type);

  if (linkError || linkErrorCode) {
    console.error("Supabase auth error returned to email confirmation:", {
      error: linkError,
      code: linkErrorCode,
    });
    redirectToExpiredLink(type);
  }

  const tokenHash = readTokenHash(firstQueryValue(searchParams.token_hash));

  if (tokenHash && isEmailOtpType(type)) {
    const next = getConfirmNextPath(firstQueryValue(searchParams.next), type);

    return (
      <div className="mx-auto flex w-full flex-1 flex-col justify-center gap-2 px-8 py-16 sm:max-w-md">
        <Image
          src="/logo.png"
          alt="Training Court"
          width={200}
          height={26}
          priority
          className="mb-8 h-auto w-[200px] self-center dark:invert"
        />
        <ConfirmCopy type={type} />
        <form
          method="post"
          action="/auth/confirm/verify"
          className="flex w-full flex-col gap-2"
        >
          <input type="hidden" name="token_hash" defaultValue={tokenHash} />
          <input type="hidden" name="type" defaultValue={type} />
          <input type="hidden" name="next" defaultValue={next} />
          <Button type="submit" className="w-full">
            <TranslatedText id="auth.confirm.continue">Continue</TranslatedText>
          </Button>
        </form>
      </div>
    );
  }

  redirectToExpiredLink(type);
}
