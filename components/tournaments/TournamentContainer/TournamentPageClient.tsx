'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useRecoilValue } from 'recoil';
import useSWR from 'swr';
import { userAtom } from '@/app/recoil/atoms/user';
import { createClient } from '@/utils/supabase/client';
import { Database } from '@/database.types';
import { TournamentContainerClient } from './TournamentContainerClient';
import {
  POCKET_TOURNAMENT_CONFIG,
  PTCG_TOURNAMENT_CONFIG,
} from '@/components/tournaments/utils/tournament-game-config';
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';
import {
  attachPocketTournamentDecks,
  attachTournamentPageDeck,
  POCKET_TOURNAMENT_COLUMNS,
  TOURNAMENT_COLUMNS,
} from '@/lib/tournament-decks';
import { collapseExactDuplicateRounds } from '@/lib/tournament-round-duplicates';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type RoundRow = Database['public']['Tables']['tournament rounds']['Row'];

const TABLES = {
  ptcg: { tournaments: 'tournaments', rounds: 'tournament rounds' },
  pocket: { tournaments: 'pocket_tournaments', rounds: 'pocket_tournament_rounds' },
} as const;

interface TournamentPageClientProps {
  tournamentId: string;
  game?: 'ptcg' | 'pocket';
  /** Where to send the visitor if the tournament doesn't exist */
  redirectTo?: string;
  initialTournament?: TournamentRow | null;
  initialRounds?: RoundRow[];
}

/**
 * Client-side body shared by all tournament share pages. The page files keep
 * a server-side generateMetadata for link previews; everything else loads here.
 */
export function TournamentPageClient({
  tournamentId,
  game = 'ptcg',
  redirectTo = '/',
  initialTournament,
  initialRounds,
}: TournamentPageClientProps) {
  const user = useRecoilValue(userAtom);
  const router = useRouter();
  const tables = TABLES[game];
  const config = game === 'pocket' ? POCKET_TOURNAMENT_CONFIG : PTCG_TOURNAMENT_CONFIG;
  // Exact copies of a round (saved twice before rounds were unique) stay out of the page's round
  // cache, so the list, the record and the next round number count each round once.
  const visibleInitialRounds = useMemo(
    () => (initialRounds === undefined ? undefined : collapseExactDuplicateRounds(initialRounds)),
    [initialRounds]
  );

  const { data: tournament, isLoading: tournamentLoading } = useSWR(
    [tables.tournaments, tournamentId],
    async () => {
      const supabase = createClient();
      // Sensitive deck fields are loaded through the tournament visibility functions.
      const { data } = await supabase
        .from(tables.tournaments)
        .select(game === 'pocket' ? POCKET_TOURNAMENT_COLUMNS : TOURNAMENT_COLUMNS)
        .eq('id', tournamentId)
        .maybeSingle();
      if (!data) return null;
      const row = data as unknown as { id: string };
      const withDeck = game === 'pocket'
        ? (await attachPocketTournamentDecks(supabase, [row]))[0]
        : await attachTournamentPageDeck(supabase, row);
      return withDeck as unknown as TournamentRow;
    },
    initialTournament !== undefined
      ? { ...HISTORICAL_SWR_OPTIONS, fallbackData: initialTournament, revalidateOnMount: false }
      : HISTORICAL_SWR_OPTIONS
  );

  const { data: rounds, isLoading: roundsLoading, mutate: mutateRounds } = useSWR(
    [tables.rounds, tournamentId],
    async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from(tables.rounds)
        .select('*')
        .eq('tournament', tournamentId)
        .order('round_num', { ascending: true });
      return collapseExactDuplicateRounds((data ?? []) as RoundRow[]);
    },
    visibleInitialRounds !== undefined
      ? { ...HISTORICAL_SWR_OPTIONS, fallbackData: visibleInitialRounds, revalidateOnMount: false }
      : HISTORICAL_SWR_OPTIONS
  );

  // Added, edited and deleted rounds go into this SWR entry, which outlives the page component.
  // When the page remounts from an older server payload (back button, router cache), the cached
  // list wins over that payload, so "Add round" never offers a number that is already saved.
  const setRounds = useCallback((update: (current: RoundRow[]) => RoundRow[]) => {
    void mutateRounds(current => collapseExactDuplicateRounds(update(current ?? visibleInitialRounds ?? [])), { revalidate: false });
  }, [mutateRounds, visibleInitialRounds]);

  useEffect(() => {
    if (!tournamentLoading && tournament === null) {
      router.push(redirectTo);
    }
  }, [tournamentLoading, tournament, redirectTo, router]);

  if (tournamentLoading || roundsLoading || !tournament) return null;

  return (
    <TournamentContainerClient
      tournament={tournament}
      user={user}
      rounds={rounds ?? []}
      setRounds={setRounds}
      config={config}
    />
  );
}
