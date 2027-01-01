'use client';

import { trackEvent } from '@/lib/analytics';
import { createClient } from "@/utils/supabase/client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { T } from "gt-react";
import { AddArchetype } from "./AddArchetype";
import { StatlerCodeField } from "./StatlerCodeField";
import { StatlerImportedCard } from "./StatlerImportedCard";
import { fetchStatlerList } from "@/lib/statler";
import { Sprite } from "../sprites/Sprite";
import { Button } from "../../ui/button";
import {
  Dialog,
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

export const EditableTournamentArchetype = ({ tournament, editDisabled, tableName = 'tournaments', hatType, onSaved }: { tournament: Database['public']['Tables']['tournaments']['Row'], editDisabled?: boolean; tableName?: string; hatType?: string | null; onSaved?: () => void }) => {
  const [deck, setDeck] = useState('');
  const [serverDeck, setServerDeck] = useState(tournament.deck);
  // Validated Statler code for the draft in the dialog and the saved server value.
  const serverStatlerFromRow = tournament.statler_code ?? null;
  const [statlerCode, setStatlerCode] = useState<string | null>(null);
  const [resolvedStatlerDeck, setResolvedStatlerDeck] = useState<string | null>(null);
  // Archetype name for the imported card: known right after a submit, fetched once for an already-saved code.
  const [statlerName, setStatlerName] = useState<{ code: string; name: string } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const savePending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [revealedTournamentId, setRevealedTournamentId] = useState<string | null>(null);
  const [serverStatlerCode, setServerStatlerCode] = useState<string | null>(serverStatlerFromRow);
  const supportsStatler = tableName === STATLER_TABLE;

  const isOver = isTournamentOver(tournament.date_to);
  const spritesPublic = tournament.sprites_public === true || revealedTournamentId === tournament.id;
  const spritesVisible = isOver || spritesPublic;
  const canRevealSprites = supportsStatler && tournament.sprites_public !== undefined && !spritesVisible;

  useEffect(() => {
    setServerStatlerCode(serverStatlerFromRow);
  }, [serverStatlerFromRow]);

  useEffect(() => {
    setServerDeck(tournament.deck);
  }, [tournament.deck]);

  const saveDeck = useCallback(async (deck: string, code: string | null = null, revealSprites = false) => {
    const statlerCodeToSave = supportsStatler ? code : null;
    const supabase = createClient();

    // Only touch statler_code when it changes, so ordinary deck saves keep working
    // even before the statler_code migration has been applied.
    const statlerChanged = supportsStatler && statlerCodeToSave !== serverStatlerCode;
    const update: Record<string, string | boolean | null> = { deck };
    if (statlerChanged) update.statler_code = statlerCodeToSave;
    if (revealSprites) update.sprites_public = true;

    const write = supabase.from(tableName).update(update).eq('id', tournament.id);
    const { error } = revealSprites ? await write.select('id').single() : await write;

    if (error) throw error;

    setServerDeck(deck);
    if (supportsStatler) setServerStatlerCode(statlerCodeToSave);
    onSaved?.();
  }, [supportsStatler, serverStatlerCode, tableName, tournament.id, onSaved]);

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

  // For a saved code we don't have the name yet: refetch it once, when the dialog is opened (fail-soft, the card falls back to the code).
  useEffect(() => {
    if (!dialogOpen || !supportsStatler || !statlerCode || statlerName?.code === statlerCode) return;
    let cancelled = false;
    fetchStatlerList(statlerCode)
      .then((result) => { if (!cancelled) setStatlerName({ code: statlerCode, name: result.archetypeName }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [dialogOpen, supportsStatler, statlerCode, statlerName?.code]);

  const handleSave = async (revealSprites = false) => {
    if (savePending.current || editDisabled || !deck.trim() || (revealSprites && !canRevealSprites)) return;
    savePending.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await saveDeck(deck, statlerCode, revealSprites);
      // The app edits the deck in its tournament editor, so it's the same action here.
      trackEvent('tournament_edited', { game: supportsStatler ? 'pokemon-tcg' : 'pokemon-pocket' });
      if (revealSprites) setRevealedTournamentId(tournament.id);
      setDialogOpen(false);
    } catch {
      setSaveError(true);
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };

  const shownDeck = serverDeck;

  if (editDisabled) {
    if (!spritesVisible) return <Sprite name={null} hatType={hatType ?? undefined} />;
    if (serverDeck) {
      return <Sprite name={serverDeck} hatType={hatType ?? undefined} />
    }
    return null;
  }

  const hasDeck = !!serverDeck;

  return (
    <Dialog open={dialogOpen} onOpenChange={(open) => {
      // Opening always starts from what is saved, so an abandoned edit (e.g. removing the Statler import and cancelling) doesn't linger.
      if (savePending.current) return;
      if (open) {
        setSaveError(false);
        setDeck(serverDeck ?? '');
        setStatlerCode(serverStatlerCode);
        setResolvedStatlerDeck(serverStatlerCode ? serverDeck ?? null : null);
      }
      setDialogOpen(open);
    }}>
      <DialogTrigger asChild>
        {hasDeck ? (
          <Button variant="ghost" size="sm" className="h-auto p-0 hover:bg-transparent" aria-label="Edit deck">
            <Sprite name={shownDeck} hatType={hatType ?? undefined} />
          </Button>
        ) : (
          <Button variant="secondary" size="sm">Add deck</Button>
        )}
      </DialogTrigger>
      <DialogContent
        ref={contentRef}
        onOpenAutoFocus={(event) => {
          // Don't let the (optional) Statler field grab focus: keep the pre-Statler behavior of
          // starting on the first pokemon select, or on the dialog itself when there is no enabled
          // select (e.g. the selects are disabled while a Statler deck is set).
          event.preventDefault();
          const first = contentRef.current?.querySelector<HTMLElement>('[role="combobox"]:not(:disabled)');
          (first ?? contentRef.current)?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{hasDeck ? `Edit your deck for ${tournament.name}` : `Add your deck for ${tournament.name}`}</DialogTitle>
        </DialogHeader>
        {supportsStatler && (
          statlerCode ? (
            <StatlerImportedCard
              code={statlerCode}
              deck={deck}
              name={statlerName?.code === statlerCode ? statlerName.name : null}
              onRemove={() => {
                // Unlink from Statler: the code field comes back and the pickers re-enable with the current picks kept.
                setStatlerCode(null);
                setResolvedStatlerDeck(null);
              }}
            />
          ) : (
            <StatlerCodeField
              onResolved={(result) => {
                setDeck(result.deck);
                setStatlerCode(result.code);
                setStatlerName({ code: result.code, name: result.archetypeName });
                setResolvedStatlerDeck(result.deck);
              }}
            />
          )
        )}
        <AddArchetype
          archetype={deck}
          isDisabled={supportsStatler && !!statlerCode}
          setArchetype={(newDeck) => {
            setDeck(newDeck);
            // Manually changing the picks away from the Statler list's archetype unlinks the code.
            if (newDeck !== resolvedStatlerDeck) setStatlerCode(null);
          }}
        />
        {!spritesVisible && (
          <p className="my-0 text-sm">
            <T id="tournaments.deck.visibilityHint">Your deck is saved to your account. Only you can see it during the event; others will see it after the tournament ends.</T>
            {canRevealSprites && ' You can share them early with anyone who can view this tournament.'}
          </p>
        )}
        {spritesPublic && !isOver && <p className="my-0 text-sm">Your sprites are visible on the shared tournament page.</p>}
        {saveError && <p role="alert" className="my-0 text-sm text-destructive">Could not save your deck. Try again.</p>}
        <div className={canRevealSprites ? "grid gap-2 sm:grid-cols-2" : "grid"}>
          <Button disabled={saving || !deck.trim()} onClick={() => handleSave()}>Save</Button>
          {canRevealSprites && (
            <Button variant="outline" disabled={saving || !deck.trim()} onClick={() => handleSave(true)}>
              Show my sprites now
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
