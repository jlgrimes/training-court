import { ForgotPasswordClient } from "./ForgotPasswordClient";

export default function ForgotPassword({
  searchParams,
}: {
  searchParams: { message?: string; error?: string };
}) {
  // Auth routes send expired or already-used email links here with
  // ?error=link_expired.
  const initialMessage =
    searchParams?.error === "link_expired"
      ? "link-expired"
      : searchParams?.message;

  return <ForgotPasswordClient initialMessage={initialMessage} />;
}
