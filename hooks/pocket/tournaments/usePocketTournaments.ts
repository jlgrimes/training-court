'use client'

import useSWR from 'swr';
import { fetchPocketTournaments } from './usePocketTournaments.utils';
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';

export function usePocketTournaments(userId: string | undefined, limit?: number) {
  const { data, isLoading, error, mutate } = useSWR(
    userId ? ['pocket-tournaments', userId, limit ?? 'all'] : null,
    () => fetchPocketTournaments(userId, limit),
    HISTORICAL_SWR_OPTIONS
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  };
}
