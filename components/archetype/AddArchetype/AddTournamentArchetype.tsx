'use client';

import { createClient } from "@/utils/supabase/client";
import React, { useCallback, useEffect, useState } from "react";
import { AddArchetype } from "./AddArchetype";
import { StatlerCodeField } from "./StatlerCodeField";
import { Sprite } from "../sprites/Sprite";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Database } from "@/database.types";
import { isTournamentOver } from "@/components/tournaments/utils/tournaments.utils";
import { flushLegacyDeckCookies } from "./legacyDeckCookies";

// Statler deck codes are only supported for PTCG tournaments (the pocket table has no statler_code column).
const STATLER_TABLE = 'tournaments';

export const EditableTournamentArchetype = ({ tournament, editDisabled, tableName = 'tournaments', hatType }: { tournament: Database['public']['Tables']['tournaments']['Row'], editDisabled?: boolean; tableName?: string; hatType?: string | null }) => {
  const [deck, setDeck] = useState('');
  const [serverDeck, setServerDeck] = useState(tournament.deck);
  // Validated Statler code for the draft in the dialog and the saved server value.
  const serverStatlerFromRow = tournament.statler_code ?? null;
  const [statlerCode, setStatlerCode] = useState<string | null>(null);
  const [resolvedStatlerDeck, setResolvedStatlerDeck] = useState<string | null>(null);
  const [serverStatlerCode, setServerStatlerCode] = useState<string | null>(serverStatlerFromRow);
  const supportsStatler = tableName === STATLER_TABLE;

  // The deck is always saved, but only revealed (here and everywhere else) once the tournament is over.
  const isOver = isTournamentOver(tournament.date_to);

  useEffect(() => {
    setServerStatlerCode(serverStatlerFromRow);
  }, [serverStatlerFromRow]);

  useEffect(() => {
    setServerDeck(tournament.deck);
  }, [tournament.deck]);

  const saveDeck = useCallback(async (deck: string, code: string | null = null) => {
    const statlerCodeToSave = supportsStatler ? code : null;
    const supabase = createClient();

    // Only touch statler_code when it changes, so ordinary deck saves keep working
    // even before the statler_code migration has been applied.
    const statlerChanged = supportsStatler && statlerCodeToSave !== serverStatlerCode;
    const update: Record<string, string | null> = statlerChanged ? { deck, statler_code: statlerCodeToSave } : { deck };

    const { error } = await supabase.from(tableName).update(update).eq('id', tournament.id);

    if (error) throw error;

    setServerDeck(deck);
    if (supportsStatler) setServerStatlerCode(statlerCodeToSave);
  }, [supportsStatler, serverStatlerCode, tableName, tournament.id]);

  // TODO(remove): one-time upload of decks left in the old local cookies. See legacyDeckCookies.ts.
  useEffect(() => {
    if (editDisabled) return;
    void flushLegacyDeckCookies({ tournamentId: tournament.id, dbDeck: tournament.deck, save: saveDeck });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editDisabled, tournament.id]);

  // Keep the dialog draft in sync with the saved deck. The real deck is always available here, even while hidden.
  useEffect(() => {
    if (serverDeck) {
      setDeck(serverDeck);
      setStatlerCode(serverStatlerCode);
      setResolvedStatlerDeck(serverStatlerCode ? serverDeck : null);
    }
  }, [serverDeck, serverStatlerCode]);

  // Until the tournament is over everyone (the owner included) sees a question mark.
  const shownDeck = isOver ? serverDeck : null;

  if (editDisabled) {
    // Viewers can't tell whether a deck is set yet: the database doesn't return it to them until the event is over.
    if (!isOver) return <Sprite name={null} hatType={hatType ?? undefined} />;
    if (serverDeck) {
      return <Sprite name={serverDeck} hatType={hatType ?? undefined} />
    }
    return null;
  }

  const hasDeck = !!serverDeck;

  return (
    <Dialog>
      <DialogTrigger asChild>
        {hasDeck ? (
          <Button variant="ghost" size="sm" className="h-auto p-0 hover:bg-transparent" aria-label="Edit deck">
            <Sprite name={shownDeck} hatType={hatType ?? undefined} />
          </Button>
        ) : (
          <Button variant="secondary" size="sm">Add deck</Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{hasDeck ? `Edit your deck for ${tournament.name}` : `Add your deck for ${tournament.name}`}</DialogTitle>
        </DialogHeader>
        {supportsStatler && (
          <StatlerCodeField
            linkedCode={statlerCode}
            onResolved={(result) => {
              setDeck(result.deck);
              setStatlerCode(result.code);
              setResolvedStatlerDeck(result.deck);
            }}
          />
        )}
        <AddArchetype
          archetype={deck}
          setArchetype={(newDeck) => {
            setDeck(newDeck);
            // Manually changing the picks away from the Statler list's archetype unlinks the code.
            if (newDeck !== resolvedStatlerDeck) setStatlerCode(null);
          }}
        />
        {!isOver && (
          <p className="my-0 text-sm">
            Your deck is saved right away but stays hidden (shown as a question mark) for everyone, including you, until the tournament is over.
            You can always open this dialog to see or change it.
          </p>
        )}
        <DialogClose asChild>
          <Button disabled={deck.length === 0} onClick={() => saveDeck(deck, statlerCode)}>Save</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
