import { cache } from 'react';
import { Database } from '@/database.types';
import { createClient } from '@/utils/supabase/server';
import { attachTournamentPageDeck, TOURNAMENT_COLUMNS } from '@/lib/tournament-decks';

// cache() deduplicates calls within the same request
// So if generateMetadata and page both call fetchTournament, it only queries once
export const fetchTournament = cache(async (tournamentId: string) => {
  const supabase = createClient();

  const { data: tournamentData } = await supabase.from('tournaments').select(TOURNAMENT_COLUMNS).eq('id', tournamentId).returns<Omit<Database['public']['Tables']['tournaments']['Row'], 'deck' | 'statler_code'>[]>().maybeSingle();
  if (!tournamentData) return tournamentData;

  const withDeck = await attachTournamentPageDeck(supabase, tournamentData);
  return withDeck as Database['public']['Tables']['tournaments']['Row'];
});

export const fetchRounds = cache(async (tournamentId: string) => {
  const supabase = createClient();

  const { data: rounds } = await supabase.from('tournament rounds').select('*').eq('tournament', tournamentId).order('round_num', { ascending: true });
  return rounds;
});

export const fetchRoundsForUser = cache(async (userId: string | undefined) => {
  if (!userId) return null;

  const supabase = createClient();

  const { data: rounds } = await supabase.from('tournament rounds').select('*').eq('user', userId).order('round_num', { ascending: true }).returns<Database['public']['Tables']['tournament rounds']['Row'][]>();
  return rounds;
});