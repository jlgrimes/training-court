'use client'

import { useCallback } from 'react';
import { useSWRConfig } from 'swr';
import { isTournamentCacheKeyForUser } from '@/lib/swr-options';

/**
 * Call after saving a tournament, its deck or its rounds. Lists opened less than a minute earlier are
 * otherwise reused as they were, so a deck just picked stays a question mark and the record stays 0-0
 * (feedback 913, 952, 985). The old list stays on screen until the fresh one arrives.
 */
export function useRefreshTournaments(userId: string | undefined) {
  const { mutate } = useSWRConfig();
  return useCallback(() => {
    void mutate((key) => isTournamentCacheKeyForUser(key, userId));
  }, [mutate, userId]);
}
