import { Header } from "@/components/ui/header";
import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Training Court collects, uses and protects your data.',
};

const CONTACT_EMAIL = 'hi@jared.gr';

export default function PrivacyPolicy() {
  return (
    <div className="flex-1 flex flex-col w-full h-full p-8 sm:max-w-2xl gap-4">
      <Header description="Last updated: December 11, 2026">Privacy Policy</Header>

      <p>
        Training Court (the website at trainingcourt.app and the Training Court iOS app) is a
        battle log and tournament tracker for the Pokémon Trading Card Game. The website also
        supports Pokémon TCG Pocket; the iOS app covers Pokémon TCG Live. It is made and
        run by Jared Grimes. This policy explains what we collect, why, and the choices you
        have. If anything is unclear, email{' '}
        <a className="text-blue-500 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2 className="text-lg font-semibold mt-4">What we collect</h2>
      <ul className="list-disc pl-6 flex flex-col gap-2">
        <li>
          <strong>Account information.</strong> Your email address and a password. Passwords are
          handled by our authentication provider (Supabase) and are stored hashed; we never see
          your password in plain text.
        </li>
        <li>
          <strong>Content you add.</strong> Battle logs you import (the text you paste from
          Pokémon TCG Live), the decks, results, turn order and notes you attach to them, your
          tournaments, rounds, placements and notes, saved decklists, your Pokémon TCG Live
          username if you set one, your avatar and display preferences, and the friends you
          connect with in the app.
        </li>
        <li>
          <strong>Feedback.</strong> If you send feedback through the website, we store the
          message and the email address you provide.
        </li>
        <li>
          <strong>Website analytics.</strong> The website uses Vercel Web Analytics and Vercel Speed
          Insights to count page views, measure performance and record a few product events (for
          example, that a battle log was added). These tools do not use advertising identifiers
          and do not follow you across other sites.
        </li>
        <li>
          <strong>Technical data.</strong> Like any web service, our hosting providers receive your
          IP address and basic device and browser information when your device connects to them.
        </li>
      </ul>

      <h2 className="text-lg font-semibold mt-4">What the iOS app does and does not do</h2>
      <ul className="list-disc pl-6 flex flex-col gap-2">
        <li>
          The app signs you in with your Training Court account and keeps your session on your
          device so you stay signed in.
        </li>
        <li>
          The app reads your clipboard only when you tap the Paste button, to import a Pokémon
          TCG Live battle log you copied. It does not read your clipboard in the background.
        </li>
        <li>
          The app has no third-party advertising, no analytics or crash-reporting SDKs, and does
          not track you across other companies&apos; apps and websites. We do not use your data
          for advertising and we do not sell it.
        </li>
        <li>
          To draw Pokémon artwork, the app downloads images from the Limitless TCG image host and
          from trainingcourt.app. Those servers see your IP address when you load the images.
        </li>
        <li>
          Apple may provide us with standard, aggregated App Store and TestFlight information,
          such as crash reports you choose to share with developers. We cannot tie it to your
          account.
        </li>
      </ul>

      <h2 className="text-lg font-semibold mt-4">How we use it</h2>
      <p>
        We use your information to run the service: to sign you in, to store and show your battle
        logs and tournaments across the website and the app, to let friends see what you choose to
        share, to answer feedback and support requests, and to keep the service secure and fast.
        We do not use it for advertising or profiling.
      </p>

      <h2 className="text-lg font-semibold mt-4">Who we share it with</h2>
      <p>We do not sell your personal information. We rely on a few service providers to operate Training Court:</p>
      <ul className="list-disc pl-6 flex flex-col gap-2">
        <li>Supabase, for authentication and our database.</li>
        <li>Vercel, for website hosting, web analytics and performance monitoring.</li>
        <li>
          Statler (statler.gg) and Limitless TCG, for public tournament and card data that we
          look up. We do not send them your account information.
        </li>
      </ul>
      <p>
        Friends you connect with can see the information you choose to share with them, such as
        your tournament results. We may also disclose information if the law requires it.
      </p>

      <h2 className="text-lg font-semibold mt-4">Retention and deletion</h2>
      <p>
        We keep your data for as long as your account exists. You can delete your account from the
        Preferences page on the website (trainingcourt.app/preferences). Doing so removes your
        ability to sign in, clears your profile details (Pokémon TCG Live username, avatar and game
        preferences) and removes your friend connections and pending friend requests. Battle logs,
        tournaments and other records you created are not yet erased automatically by that button.
        To have all of your data permanently erased, email{' '}
        <a className="text-blue-500 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{' '}
        from the address on your account and we will delete it. Backups are overwritten on our
        providers&apos; normal schedule.
      </p>

      <h2 className="text-lg font-semibold mt-4">Your choices and rights</h2>
      <p>
        You can view and edit your battle logs and tournaments in the app or on the website at any
        time. Depending on where you live, you may have the right to access, correct, export or
        delete your personal information. Email us and we will help.
      </p>

      <h2 className="text-lg font-semibold mt-4">Children</h2>
      <p>
        Training Court is not directed to children under 13, and we do not knowingly collect
        personal information from them. If you believe a child has given us information, contact us
        and we will delete it.
      </p>

      <h2 className="text-lg font-semibold mt-4">Changes</h2>
      <p>
        If we change this policy we will update the date above. If the change is significant we
        will tell you in the app or on the website.
      </p>

      <h2 className="text-lg font-semibold mt-4">Not affiliated with Nintendo or The Pokémon Company</h2>
      <p>
        Training Court is an independent, fan-made project. It is not affiliated with, endorsed by,
        or sponsored by Nintendo, Creatures Inc., GAME FREAK inc., or The Pokémon Company.
        Pokémon and Pokémon character names are trademarks of their respective owners.
      </p>

      <h2 className="text-lg font-semibold mt-4">Contact</h2>
      <p>
        Questions or requests: <a className="text-blue-500 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        {' '}or visit our <Link className="text-blue-500 underline" href="/support">support page</Link>.
      </p>
    </div>
  );
}
