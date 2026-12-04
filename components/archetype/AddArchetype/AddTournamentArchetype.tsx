'use client';

import { createClient } from "@/utils/supabase/client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import { isAfter } from "date-fns";
import { getCookie, setCookie, removeCookie } from 'typescript-cookie';

const getLocalDeckCookieKey = (tournamentId: string) => `buddy-poffin__local-deck-for-${tournamentId}`
const getLocalStatlerCookieKey = (tournamentId: string) => `buddy-poffin__local-statler-code-for-${tournamentId}`

// Statler deck codes are only supported for PTCG tournaments (the pocket table has no statler_code column).
const STATLER_TABLE = 'tournaments';

export const EditableTournamentArchetype = ({ tournament, editDisabled, tableName = 'tournaments', hatType }: { tournament: Database['public']['Tables']['tournaments']['Row'], editDisabled?: boolean; tableName?: string; hatType?: string | null }) => {
  const [deck, setDeck] = useState('');
  const [serverDeck, setServerDeck] = useState(tournament.deck);
  const [clientDeck, setClientDeck] = useState<string | undefined>();
  // Validated Statler code for the draft in the dialog, the saved server value and the local (pre-tournament-end) value.
  const serverStatlerFromRow = tournament.statler_code ?? null;
  const [statlerCode, setStatlerCode] = useState<string | null>(null);
  const [resolvedStatlerDeck, setResolvedStatlerDeck] = useState<string | null>(null);
  const [serverStatlerCode, setServerStatlerCode] = useState<string | null>(serverStatlerFromRow);
  const [clientStatlerCode, setClientStatlerCode] = useState<string | null>(null);
  const supportsStatler = tableName === STATLER_TABLE;

  const shouldLocalizeDeckInput = useMemo(() => {
    if (isAfter(Date.now(), tournament.date_to)) return false;
    return true;
  }, [tournament.date_to]);

  useEffect(() => {
    setClientDeck(getCookie(getLocalDeckCookieKey(tournament.id)));
    setClientStatlerCode(getCookie(getLocalStatlerCookieKey(tournament.id)) ?? null);
  }, [tournament.id]);

  useEffect(() => {
    setServerStatlerCode(serverStatlerFromRow);
  }, [serverStatlerFromRow]);

  useEffect(() => {
    setServerDeck(tournament.deck);
  }, [tournament.deck]);

  const setArchetype = useCallback(async (deck: string, code: string | null = null) => {
    const statlerCodeToSave = supportsStatler ? code : null;

    if (shouldLocalizeDeckInput) {
      setCookie(getLocalDeckCookieKey(tournament.id), deck, { expires: 70 });
      if (statlerCodeToSave) {
        setCookie(getLocalStatlerCookieKey(tournament.id), statlerCodeToSave, { expires: 70 });
      } else {
        removeCookie(getLocalStatlerCookieKey(tournament.id));
      }
      setClientStatlerCode(statlerCodeToSave);
      return setClientDeck(deck);
    }

    const supabase = createClient();

    // Only touch statler_code when it changes, so ordinary deck saves keep working
    // even before the statler_code migration has been applied.
    const statlerChanged = supportsStatler && statlerCodeToSave !== serverStatlerCode;
    const update: Record<string, string | null> = statlerChanged ? { deck, statler_code: statlerCodeToSave } : { deck };

    const { error } = await supabase.from(tableName).update(update).eq('id', tournament.id);

    if (error) throw error;

    setServerDeck(deck);
    if (supportsStatler) setServerStatlerCode(statlerCodeToSave);
  }, [shouldLocalizeDeckInput, supportsStatler, serverStatlerCode, tableName, tournament.id]);

  useEffect(() => {
    if (clientDeck && !shouldLocalizeDeckInput) {
      removeCookie(getLocalDeckCookieKey(tournament.id));
      removeCookie(getLocalStatlerCookieKey(tournament.id));
      setArchetype(clientDeck, clientStatlerCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientDeck, shouldLocalizeDeckInput, tournament.id]);

  useEffect(() => {
    if (clientDeck) {
      setDeck(clientDeck);
      setStatlerCode(clientStatlerCode);
      setResolvedStatlerDeck(clientStatlerCode ? clientDeck : null);
      return;
    }

    if (serverDeck) {
      setDeck(serverDeck);
      setStatlerCode(serverStatlerCode);
      setResolvedStatlerDeck(serverStatlerCode ? serverDeck : null);
    }
  }, [clientDeck, serverDeck, clientStatlerCode, serverStatlerCode]);

  if (editDisabled) {
    if (serverDeck) {
      return <Sprite name={serverDeck} hatType={hatType ?? undefined} />
    }
    return null;
  }

  const displayDeck = clientDeck ?? serverDeck;

  return (
    <Dialog>
      <DialogTrigger asChild>
        {displayDeck ? (
          <Button variant="ghost" size="sm" className="h-auto p-0 hover:bg-transparent" aria-label="Edit deck">
            <Sprite name={displayDeck} hatType={hatType ?? undefined} />
          </Button>
        ) : (
          <Button variant="secondary" size="sm">Add deck</Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{displayDeck ? `Edit your deck for ${tournament.name}` : `Add your deck for ${tournament.name}`}</DialogTitle>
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
        {shouldLocalizeDeckInput && (
          <p className="my-0 text-sm">
            Adding your deck before the tournament is over will be localized, and not uploaded to the cloud until after the tournament is over.
            This is to preserve the integrity of the tournament for all participants.
          </p>
        )}
        <DialogClose asChild>
          <Button disabled={deck.length === 0} onClick={() => setArchetype(deck, statlerCode)}>Save</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
