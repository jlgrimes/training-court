'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { useUserData } from './user-data/useUserData';
import {
  GameId,
  isGameEnabled,
  normalizePreferredGames,
} from '@/lib/game-preferences';
import { useAuthGuard } from './useAuthGuard';

export function usePreferredGames() {
  const user = useRecoilValue(userAtom);
  const { data: userData, isLoading, error } = useUserData(user?.id);
  return {
    preferredGames: normalizePreferredGames(userData?.preferred_games),
    loading: isLoading || !!error,
  };
}

/**
 * Auth guard + game-preference gate: redirects unauthenticated visitors,
 * and sends users who haven't enabled `gameId` to /preferences.
 * Mirrors the old server-side fetchPreferredGames + redirect pattern.
 */
export function useGameGuard(gameId: GameId) {
  const { user, loading: authLoading } = useAuthGuard();
  const { preferredGames, loading: prefsLoading } = usePreferredGames();
  const router = useRouter();

  const loading = authLoading || (!!user && prefsLoading);
  const enabled = isGameEnabled(preferredGames, gameId);

  useEffect(() => {
    if (!loading && user && !enabled) {
      router.push('/preferences');
    }
  }, [loading, user, enabled, router]);

  return { user: enabled ? user : null, loading, enabled };
}
