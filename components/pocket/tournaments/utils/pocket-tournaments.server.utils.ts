import { cache } from "react";
import { createClient } from "@/utils/supabase/server";
import { PocketTournament, PocketTournamentRound } from "../pocket-tournaments.types";
import { attachPocketTournamentDecks, POCKET_TOURNAMENT_COLUMNS } from "@/lib/tournament-decks";

// cache() deduplicates calls within the same request
export const fetchPocketTournament = cache(async (tournamentId: string) => {
  const supabase = createClient();
  const { data } = await supabase
    .from('pocket_tournaments')
    .select(POCKET_TOURNAMENT_COLUMNS)
    .eq('id', tournamentId)
    .returns<Omit<PocketTournament, 'deck'>[]>()
    .maybeSingle();

  if (!data) return null;
  const [withDeck] = await attachPocketTournamentDecks(supabase, [data]);
  return withDeck as PocketTournament;
});

export const fetchPocketRounds = cache(async (tournamentId: string) => {
  const supabase = createClient();
  const { data } = await supabase
    .from('pocket_tournament_rounds')
    .select('*')
    .eq('tournament', tournamentId)
    .order('round_num', { ascending: true })
    .returns<PocketTournamentRound[]>();

  return data ?? null;
});

export const fetchPocketRoundsForUser = cache(async (userId: string | undefined) => {
  if (!userId) return null;

  const supabase = createClient();
  const { data } = await supabase
    .from('pocket_tournament_rounds')
    .select('*')
    .eq('user', userId)
    .order('round_num', { ascending: true })
    .returns<PocketTournamentRound[]>();

  return data ?? null;
});
