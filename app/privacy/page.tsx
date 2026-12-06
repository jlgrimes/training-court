import { Header } from "@/components/ui/header";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What the Training Court app and website collect, why, and how to delete it.",
};

// Plain English on purpose: this is the privacy policy URL given to App Store Connect, so
// it stays in one language and is edited by hand (see ios/AppStore/README.md).
const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: "The short version",
    body: (
      <>
        Training Court keeps the games and tournaments you save so you can look back on them.
        It has no ads, does not track you across other apps or websites, and does not sell or
        share your data for marketing. The iPhone app works without an account and then keeps
        everything on your phone.
      </>
    ),
  },
  {
    title: "Your account",
    body: (
      <>
        An account is made on trainingcourt.app with an email address and a password. We keep the
        address and an account id to sign you in and to keep your data yours. The iPhone app can
        sign in to an account you already have; it does not make new ones.
      </>
    ),
  },
  {
    title: "Your games and tournaments",
    body: (
      <>
        A battle log you import is read on your device. The game made from it (the players&apos; names
        in the log, both decks, the winner, prizes, who went first, the turns and the format you
        pick) is saved on your phone. If you are signed in, it is also saved to your account so it
        shows up on the website. Tournaments and rounds you add on the website are saved to your
        account. Only you can read your data; other players see it only where the website lets you
        share it, such as with friends you accepted.
      </>
    ),
  },
  {
    title: "Your Pokémon TCG Live name",
    body: (
      <>
        If you type your Pokémon TCG Live username into the app, it is used on your device to pick
        your side of an imported game. When you are signed in it is also stored on your account, as on
        the website.
      </>
    ),
  },
  {
    title: "Deck pictures",
    body: (
      <>
        The Pokémon pictures shown for a deck are loaded from Limitless TCG&apos;s image server. As with any
        request on the internet, that server sees your IP address.
      </>
    ),
  },
  {
    title: "What the iPhone app does not collect",
    body: (
      <>
        The iPhone app has no analytics, advertising or crash-reporting code, and does not use the
        camera, your location, your contacts or your photos.
      </>
    ),
  },
  {
    title: "This website",
    body: (
      <>
        The website uses Vercel Web Analytics and Speed Insights, which count page views and measure
        loading speed without cookies or a profile of you. Signing in sets the cookies needed to keep
        you signed in.
      </>
    ),
  },
  {
    title: "Who stores it",
    body: (
      <>
        Accounts and saved data are stored with Supabase. The website is hosted by Vercel. Each of
        them handles the data only to provide that service to Training Court.
      </>
    ),
  },
  {
    title: "Deleting your data",
    body: (
      <>
        Sign in on trainingcourt.app, open Preferences and choose Delete account. Your account and
        everything saved to it are deleted. Games saved only on your phone are deleted by deleting
        them in the app, or by deleting the app. For anything else about your data, see the{" "}
        <a href="/support">support page</a>.
      </>
    ),
  },
  {
    title: "How long it is kept",
    body: <>Your account and saved data are kept until you delete them.</>,
  },
  {
    title: "Children",
    body: (
      <>
        Training Court is not directed at children under 13 and does not knowingly collect their
        data. If you believe a child has made an account, tell us on the support page and it will be
        deleted.
      </>
    ),
  },
  {
    title: "Changes",
    body: <>If this page changes, the date below changes with it. Last updated 1 December 2026.</>,
  },
];

export default function Privacy() {
  return (
    <div className="flex-1 flex flex-col w-full h-full p-8 sm:max-w-2xl gap-4">
      <Header>Privacy</Header>
      <p className="text-muted-foreground">
        What the Training Court app and website collect, why, and how to delete it. Training Court is
        made by Jared Grimes.
      </p>
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          <p>{section.body}</p>
        </section>
      ))}
    </div>
  );
}
