'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useRecoilValue } from 'recoil';
import { useRiftboundAccess } from './useRiftboundAccess';
import { userAtom, userDataAtom, userDataLoadingAtom } from '@/app/recoil/atoms/user';
import {
  GameId,
  isGameEnabled,
  normalizePreferredGames,
} from '@/lib/game-preferences';
import { useAuthGuard } from './useAuthGuard';

export function usePreferredGames() {
  const user = useRecoilValue(userAtom);
  const userData = useRecoilValue(userDataAtom);
  const loading = useRecoilValue(userDataLoadingAtom);
  const savedGames = normalizePreferredGames(userData?.id === user?.id ? userData?.preferred_games : null);
  const optedIn = savedGames.includes('riftbound');
  const access = useRiftboundAccess(optedIn ? user?.id : undefined);

  return {
    savedGames,
    preferredGames: access.allowed ? savedGames : savedGames.filter(game => game !== 'riftbound'),
    checkingRiftbound: optedIn && access.pending,
    loading,
  };
}

/**
 * Auth guard + game-preference gate: redirects unauthenticated visitors,
 * and sends users who haven't enabled `gameId` to /preferences.
 * Mirrors the old server-side fetchPreferredGames + redirect pattern.
 */
export function useGameGuard(gameId: GameId) {
  const { user, loading: authLoading } = useAuthGuard();
  const { preferredGames, loading: prefsLoading, checkingRiftbound } = usePreferredGames();
  const router = useRouter();

  const loading = authLoading || (!!user && (prefsLoading || (gameId === 'riftbound' && checkingRiftbound)));
  const enabled = isGameEnabled(preferredGames, gameId);

  useEffect(() => {
    if (!loading && user && !enabled) {
      router.push('/preferences');
    }
  }, [loading, user, enabled, router]);

  return { user, loading, enabled };
}
