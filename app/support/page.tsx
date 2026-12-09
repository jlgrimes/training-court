import { Header } from "@/components/ui/header";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Support",
  description: "How to import a battle log into Training Court and how to get help.",
};

// Plain English on purpose: this is the support URL given to App Store Connect.
const answers: { question: string; answer: React.ReactNode }[] = [
  {
    question: "Importing a game",
    answer: (
      <>
        In Pokémon TCG Live, copy the game&apos;s battle log. In Training Court, tap Paste, or open a
        .txt file of the log, or drag the text onto the app. Pick which player you are, check the
        decks and the winner, and tap Save.
      </>
    ),
  },
  {
    question: "It picked the wrong deck",
    answer: <>Before you save, edit the deck name in the Your deck or Opponent&apos;s deck field on the review screen. Decks you see on the website use the same names.</>,
  },
  {
    question: "My games are not on the website",
    answer: (
      <>
        Games stay on your phone until you sign in to your trainingcourt.app account from the
        Account screen in the app. Once signed in, new games upload as you save them, and Sync on
        the Account screen uploads the ones saved before.
      </>
    ),
  },
  {
    question: "I do not have an account",
    answer: (
      <>
        You can use the app without one. To sync, make an account at{" "}
        <a href="https://trainingcourt.app/login">trainingcourt.app</a> and sign in to it in the app.
      </>
    ),
  },
  {
    question: "Deleting my account",
    answer: (
      <>
        Sign in on trainingcourt.app, open Preferences and choose Delete account. See the{" "}
        <a href="/privacy">privacy page</a> for what is deleted.
      </>
    ),
  },
  {
    question: "Something is not working",
    answer: (
      <>
        Tell us what happened by opening an issue at{" "}
        <a href="https://github.com/jlgrimes/training-court/issues">
          github.com/jlgrimes/training-court/issues
        </a>
        , or use the bug report button in the sidebar of trainingcourt.app. Please do not paste passwords into either.
      </>
    ),
  },
];

export default function Support() {
  return (
    <div className="flex-1 flex flex-col w-full h-full p-8 sm:max-w-2xl gap-4">
      <Header>Support</Header>
      <p className="text-muted-foreground">
        Help with the Training Court app and website. See also the <a href="/privacy">privacy page</a>.
      </p>
      {answers.map((item) => (
        <section key={item.question} className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{item.question}</h2>
          <p>{item.answer}</p>
        </section>
      ))}
    </div>
  );
}
