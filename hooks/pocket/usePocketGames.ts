'use client'

import { withDeadline } from '@/lib/with-deadline';
import useSWR from 'swr'
import { fetchPocketGames } from './usePocketGames.utils';
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';

export function usePocketGames(userId: string | undefined, limit?: number) {
  const { data, isLoading, error, mutate } = useSWR(
    userId ? ['pocket-games', userId, limit ?? 'all'] : null,
    () => withDeadline(20000, () => fetchPocketGames(userId, limit)),
    HISTORICAL_SWR_OPTIONS
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  }
}
