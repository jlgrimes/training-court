import { PublicOnly } from "@/components/auth/PublicOnly";
import { LoginPageClient } from "./LoginPageClient";

export default function Login({
  searchParams,
}: {
  searchParams: { message?: string };
}) {
  const message = searchParams?.message;
  const login = <LoginPageClient initialMessage={message} />;

  // Someone signed in who requests a password reset lands here with a message
  // to read ("check your inbox"), so don't redirect past it.
  if (message) return login;

  return <PublicOnly to="/home">{login}</PublicOnly>;
}
