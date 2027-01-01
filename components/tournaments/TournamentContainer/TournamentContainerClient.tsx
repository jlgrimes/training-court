'use client';

import { trackEvent } from '@/lib/analytics';
import { Database } from "@/database.types"
import TournamentRoundList from "../TournamentRoundList";
import { User } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { EditableTournamentArchetype } from "@/components/archetype/AddArchetype/AddTournamentArchetype";
import { displayTournamentDate, getRecord } from "../utils/tournaments.utils";
import AddTournamentRound from "../AddTournamentRound/AddTournamentRound";
import { TournamentPoints } from "@/components/profile-cards/TournamentPoints";
import { TournamentEditDialog } from "./TournamentEditDialog";
import { DateRange } from "react-day-picker";
import { parseISO } from "date-fns";
import { TournamentDeleteDialog } from "./TournamentDeleteDialog";
import { TournamentCategoryBadge } from "../Category/TournamentCategoryBadge";
import { TournamentCategory } from "../Category/tournament-category.types";
import { TournamentPlacement } from "../Placement/tournament-placement.types";
import { TournamentPlacementBadge } from "../Placement/TournamentPlacementBadge";
import { preload } from "swr";
import { USE_LIMITLESS_SPRITES_KEY } from "@/components/archetype/sprites/sprites.constants";
import { fetchLimitlessSprites } from "@/components/archetype/sprites/sprites.utils";
import { TournamentFormatBadge } from "../Format/tournamentFormatBadge";
import { TournamentNotesDialog } from "./TournamentNotesDialog";
import { TournamentGameConfig } from "../utils/tournament-game-config";
import { isPremiumUser } from "@/components/premium/premium.utils";
import { HatEditDialog } from "@/components/hats/HatEditDialog";
import { nextRoundNumber } from "../../../packages/core/src/tournaments/options";

type RoundRow = Database['public']['Tables']['tournament rounds']['Row'];

interface TournamentContainerClientProps {
  tournament: Database['public']['Tables']['tournaments']['Row'];
  rounds: RoundRow[];
  /**
   * Writes round changes to the page's shared round cache. Rounds are not copied into local
   * state: a copy is lost on remount and the page falls back to an older list, offering a
   * round number that is already saved (feedback 936, 943, 1026).
   */
  setRounds: (update: (current: RoundRow[]) => RoundRow[]) => void;
  /** Called after the deck, details or hat are saved, so the lists elsewhere pick up the change. */
  onTournamentSaved: () => void;
  user: User | undefined | null;
  config: TournamentGameConfig;
}

export const TournamentContainerClient = (props: TournamentContainerClientProps) => {
  const config = props.config;
  const { rounds, setRounds, onTournamentSaved } = props;
  const [tournamentName, setTournamentName] = useState(props.tournament.name);
  // @TODO: Date is still shifting for some people. When they save, the date adjusts to an unexpected date. This needs to be fixed
  const [tournamentDate, setTournamentDate] = useState<DateRange>({ from: parseISO( props.tournament.date_from), to: parseISO(props.tournament.date_to) });
  const [tournamentCategory, setTournamentCategory] = useState<TournamentCategory | null>(props.tournament.category as TournamentCategory | null);
  const [tournamentPlacement, setTournamentPlacement] = useState<TournamentPlacement | null>(props.tournament.placement as TournamentPlacement | null);
  const [tournamentFormat, setTournamentFormat] = useState<string | null>(props.tournament.format);
  const [tournamentDeck, setTournamentDeck] = useState<string | null>(props.tournament.deck);
  const [tournamentDecklistId, setTournamentDecklistId] = useState<string | null>(props.tournament.decklist_id ?? null);
  const [hatType, setHatType] = useState<string | null>(props.tournament.hat_type ?? null);
  const [tournamentNotes, setTournamentNotes] = useState(props.tournament.notes);
  const prevLenRef = useRef<number>(props.rounds.length);

  useEffect(() => {
    const prev = prevLenRef.current;
    const curr = rounds.length;

    if (curr > prev) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    prevLenRef.current = curr;
  }, [rounds.length]);

  useEffect(() => {
    preload(USE_LIMITLESS_SPRITES_KEY, fetchLimitlessSprites);
  }, []);

  const updateClientRoundsOnAdd = useCallback((newRound: RoundRow) => {
    setRounds(current => [
      ...current.filter(round => round.id !== newRound.id && round.round_num !== newRound.round_num),
      newRound,
    ].sort((first, second) => first.round_num - second.round_num));
  }, [setRounds]);

  const updateClientRoundsOnEdit = useCallback((newRound: RoundRow) => {
    setRounds(current => current.map(round => round.id === newRound.id ? newRound : round));
  }, [setRounds]);

  const replaceClientRounds = useCallback((nextRounds: RoundRow[]) => {
    setRounds(() => nextRounds);
  }, [setRounds]);

  const removeClientRound = useCallback((roundId: string) => {
    setRounds(current => current.filter(round => round.id !== roundId));
  }, [setRounds]);


  const updateClientTournamentDataOnEdit = useCallback((newName: string, newDate: DateRange, newCategory: TournamentCategory | null, newPlacement: TournamentPlacement | null, newFormat: string | null, newDecklistId: string | null) => {
    setTournamentDate(newDate);
    setTournamentName(newName);
    setTournamentCategory(newCategory);
    setTournamentPlacement(newPlacement);
    setTournamentFormat(newFormat);
    setTournamentDecklistId(newDecklistId);
    onTournamentSaved();
  }, [onTournamentSaved]);

  const handleHatChange = useCallback(async (nextHat: string | null) => {
    const supabase = (await import("@/utils/supabase/client")).createClient();
    const { error } = await supabase
      .from('tournaments')
      .update({ hat_type: nextHat })
      .eq('id', props.tournament.id);
    if (error) throw error;
    trackEvent('tournament_hat_changed', { game: config.gameId });
    setHatType(nextHat);
    onTournamentSaved();
  }, [props.tournament.id, config.gameId, onTournamentSaved]);

  return (
    <div className="w-full flex justify-center px-4 sm:px-8">
      <div className="w-full max-w-xl flex flex-col flex-1 gap-2">
        <div className="flex flex-col gap-1">
          {props.user?.id === props.tournament.user && (
            <div className="flex items-center gap-2">
              <TournamentEditDialog
                tournamentId={props.tournament.id}
                tournamentName={tournamentName}
                tournamentDateRange={tournamentDate}
                tournamentCategory={tournamentCategory}
                tournamentPlacement={tournamentPlacement}
                tournamentFormat={tournamentFormat}
                tournamentDeck={tournamentDeck}
                tournamentDecklistId={tournamentDecklistId}
                user={props.user}
                updateClientTournament={updateClientTournamentDataOnEdit}
                config={config}
                formats={config.formats}
              />
              
              <TournamentNotesDialog
                tournamentId={props.tournament.id} 
                tournamentNotes={tournamentNotes}
                tournamentName={tournamentName}
                config={config}
              />
              {config.gameId === 'pokemon-tcg' && (
                <HatEditDialog
                  tournamentName={tournamentName}
                  currentHat={hatType}
                  onChange={handleHatChange}
                />
              )}
              <TournamentDeleteDialog
                tournamentId={props.tournament.id}
                tournamentName={tournamentName}
                config={config}
              />
            </div>
          )}
  
          <div className="flex flex-col gap-1 sm:gap-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-col min-w-0 flex-1">
                <h1 className="scroll-m-20 text-2xl font-bold tracking-tight">
                  {tournamentName}
                </h1>
                <h3 className="text-sm text-muted-foreground">
                  {displayTournamentDate(props.tournament.date_from, props.tournament.date_to)}
                </h3>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {tournamentCategory && <TournamentCategoryBadge category={tournamentCategory} />}
                  {tournamentPlacement && <TournamentPlacementBadge placement={tournamentPlacement} />}
                  {tournamentFormat && <TournamentFormatBadge format={tournamentFormat as any} />}
                  {config.gameId === 'pokemon-tcg' && props.user && (
                    <TournamentPoints key={props.tournament.id} tournamentId={props.tournament.id} />
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0">
                <h1 className="scroll-m-20 text-2xl font-bold tracking-tight">
                  {getRecord(rounds)}
                </h1>
                <EditableTournamentArchetype
                  tournament={{ ...props.tournament, deck: tournamentDeck, decklist_id: tournamentDecklistId }}
                  tableName={config.tournamentsTable}
                  hatType={hatType}
                  editDisabled={props.tournament.user !== props.user?.id}
                  onSaved={onTournamentSaved}
                />
              </div>
            </div>
          </div>

  
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4">
              <TournamentRoundList
                tournament={props.tournament}
                userId={props.user?.id}
                rounds={rounds}
                updateClientRoundsOnEdit={updateClientRoundsOnEdit}
                removeClientRound={props.user?.id === props.tournament.user ? removeClientRound : undefined}
                roundsTableName={config.roundsTable}
                hatType={hatType}
              />
              {props.user?.id === props.tournament.user && (
                <AddTournamentRound
                  tournamentId={props.tournament.id}
                  userId={props.user.id}
                  editedRoundNumber={nextRoundNumber(rounds)}
                  updateClientRounds={updateClientRoundsOnAdd}
                  replaceClientRounds={replaceClientRounds}
                  roundsTableName={config.roundsTable}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );  
}





