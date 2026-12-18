'use client';

import useSWR from 'swr';
import { RIFTBOUND } from '@/lib/riftbound-access';
import { createClient } from '@/utils/supabase/client';

export const accessKey = (userId: string) => ['riftbound-access', userId] as const;

async function checkAccess() {
  const { data, error } = await createClient().rpc('has_feature_access', { feature_key: RIFTBOUND });
  return !error && data === true;
}

// The picker and navigation share one check per account. Normal Pokémon pages
// never need the RPC unless the account has already selected Riftbound.
export function useRiftboundAccess(userId?: string) {
  const { data, error, isLoading, mutate } = useSWR(
    userId ? accessKey(userId) : null,
    checkAccess,
    { refreshInterval: 60_000, dedupingInterval: 1_000 }
  );

  return { allowed: !!userId && !error && data === true, pending: isLoading, recheck: mutate };
}
