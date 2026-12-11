import { Header } from "@/components/ui/header";
import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: 'Support',
  description: 'Get help with Training Court.',
};

const CONTACT_EMAIL = 'hi@jared.gr';

export default function Support() {
  return (
    <div className="flex-1 flex flex-col w-full h-full p-8 sm:max-w-2xl gap-4">
      <Header>Support</Header>
      <p>
        Need help with Training Court, found a bug, or have an idea? Email{' '}
        <a className="text-blue-500 underline" href={`mailto:${CONTACT_EMAIL}?subject=Training%20Court%20support`}>{CONTACT_EMAIL}</a>.
        Jared reads every message. Please include the email on your account and, if you can, what
        you were doing when the problem happened.
      </p>

      <h2 className="text-lg font-semibold mt-4">Common questions</h2>
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="font-medium">How do I import a battle log?</h3>
          <p className="text-muted-foreground">
            In Pokémon TCG Live, copy the battle log after a match, then open Training Court and
            tap Paste. The log is parsed into turns and saved to your account.
          </p>
        </div>
        <div>
          <h3 className="font-medium">How do I create an account?</h3>
          <p className="text-muted-foreground">
            Sign up on <Link className="text-blue-500 underline" href="/login">trainingcourt.app</Link> with
            your email, confirm it from the email we send you, then sign in on the website or in the
            iOS app with the same details.
          </p>
        </div>
        <div>
          <h3 className="font-medium">I forgot my password.</h3>
          <p className="text-muted-foreground">
            Use <Link className="text-blue-500 underline" href="/forgot-password">Reset Password</Link> and
            we will email you a link.
          </p>
        </div>
        <div>
          <h3 className="font-medium">How do I delete my account and data?</h3>
          <p className="text-muted-foreground">
            Sign in on the website and open Preferences to delete your account. Or email us from
            the address on your account and we will do it for you.
          </p>
        </div>
      </div>

      <p className="text-sm text-muted-foreground mt-4">
        Read our <Link className="text-blue-500 underline" href="/privacy">Privacy Policy</Link>. Training
        Court is a fan-made project and is not affiliated with Nintendo, Creatures Inc., GAME FREAK
        inc., or The Pokémon Company.
      </p>
    </div>
  );
}
