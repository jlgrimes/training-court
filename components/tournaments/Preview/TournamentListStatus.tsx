'use client';

import { useGT } from "gt-react";
import { useRecoilValue } from "recoil";
import { userAtom } from "@/app/recoil/atoms/user";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader } from "@/components/ui/card";
import { createClient } from "@/utils/supabase/client";

/**
 * Shown when the tournament list request fails. A failed read used to render as an empty list
 * (or the "add your first tournament" card), which players reported as deleted data: from Sep 8
 * to Dec 4 2026 the Pocket list query selected a column that doesn't exist and every Pocket
 * player's history looked wiped (feedback 994, 997). Say plainly that nothing was deleted.
 */
export function TournamentListLoadError({ onRetry }: { onRetry: () => void }) {
  const gt = useGT();
  return (
    <Card className="border-none" role="alert" data-testid="tournament-list-error">
      <CardHeader className="px-2 gap-2">
        <CardDescription>
          {gt("Couldn't load your tournaments. Nothing was deleted; check your connection and try again.", { $id: 'tournaments.loadError' })}
        </CardDescription>
        <div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {gt('Try again', { $id: 'common.retry' })}
          </Button>
        </div>
      </CardHeader>
    </Card>
  );
}

/**
 * Shown under an empty tournament list (web parity with the app's AccountHint). Players who made a
 * second account with another email sign into the empty one and read it as deleted data
 * (feedback 970, 986, 1088). Name the signed-in email and offer a way back to sign-in.
 * Nothing is looked up about other accounts: we never reveal which emails are registered.
 */
export function AccountHint() {
  const gt = useGT();
  const user = useRecoilValue(userAtom);
  const email = user?.email;
  if (!email) return null;

  const signInWithDifferentEmail = async () => {
    await createClient().auth.signOut();
    window.location.href = '/login';
  };

  return (
    <div className="flex flex-col items-center gap-1 px-2 text-center" data-testid="account-hint">
      <p className="text-sm text-muted-foreground">{gt('Signed in as {email}', { $id: 'account.signedInAs', email })}</p>
      <p className="text-sm text-muted-foreground">
        {gt('Missing data you saved before? It may be under a different email.', { $id: 'account.missingData' })}
      </p>
      <Button type="button" variant="ghost" size="sm" onClick={() => void signInWithDifferentEmail()}>
        {gt('Sign in with a different email', { $id: 'account.useDifferentEmail' })}
      </Button>
    </div>
  );
}
