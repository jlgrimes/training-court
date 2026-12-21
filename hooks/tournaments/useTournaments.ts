'use client'

import useSWR from 'swr'
import { fetchTournamentFacets, fetchTournaments, tournamentFilterKey, TournamentListFilter } from './useTournaments.utils'
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';

export function useTournaments(userId: string | undefined, limit?: number, filter?: TournamentListFilter) {
  const filterKey = tournamentFilterKey(filter);
  const { data, isLoading, error, mutate } = useSWR(
    userId
      ? filterKey
        ? ['tournaments', userId, limit ?? 'all', filterKey]
        : ['tournaments', userId, limit ?? 'all']
      : null,
    () => fetchTournaments(userId, limit, filter),
    HISTORICAL_SWR_OPTIONS
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  }
}

/** Category + format of all the player's tournaments, for the list's filter menus. */
export function useTournamentFacets(userId: string | undefined) {
  const { data, isLoading, error, mutate } = useSWR(
    userId ? ['tournament-facets', userId] : null,
    () => fetchTournamentFacets(userId),
    HISTORICAL_SWR_OPTIONS
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  }
}
