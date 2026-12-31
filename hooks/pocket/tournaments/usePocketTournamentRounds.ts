'use client'

import { withDeadline } from '@/lib/with-deadline';
import useSWR from 'swr';
import { fetchPocketTournamentRounds } from './usePocketTournamentRounds.utils';
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';

export function usePocketTournamentRounds(userId: string | undefined, tournamentIds?: string[]) {
  const tournamentKey = tournamentIds ? tournamentIds.join(',') : 'all';
  const { data, isLoading, error, mutate } = useSWR(
    userId ? ['pocket-tournament-rounds', userId, tournamentKey] : null,
    () => withDeadline(20000, () => fetchPocketTournamentRounds(userId, tournamentIds)),
    HISTORICAL_SWR_OPTIONS
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  };
}
