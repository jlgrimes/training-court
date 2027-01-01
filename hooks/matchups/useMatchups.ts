'use client'

import { withDeadline } from '@/lib/with-deadline';
import useSWR from 'swr'
import { fetchMatchups } from './useMatchups.utils';
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';

export function useMatchups(userId: string | undefined) {
  const { data, isLoading, error, mutate } = useSWR(
    userId ? ['matchups', userId] : null,
    () => withDeadline(20000, signal => fetchMatchups(userId, signal)),
    HISTORICAL_SWR_OPTIONS
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  }
}
