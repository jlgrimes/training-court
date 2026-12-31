'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { useRecoilValue } from 'recoil';
import { userAtom } from '../atoms/user';
import { usePreferredGames } from '@/hooks/useGameGuard';
import { useBattleLogs } from '../hooks/useBattleLogs';
import { BattleLog } from '../atoms/battle-logs';

function needsBattleLogRealtime(pathname: string) {
  return pathname === '/home'
    || pathname === '/logs'
    || pathname.startsWith('/logs/')
    || pathname === '/ptcg/logs'
    || pathname.startsWith('/ptcg/logs/');
}

/**
 * Realtime is intentionally scoped to pages that render battle-log state.
 * Other resources already reconcile through bounded SWR reads after writes.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useRecoilValue(userAtom);
  const { loading, preferredGames } = usePreferredGames();
  const enabled = !loading && preferredGames.includes('pokemon-tcg');
  const { addBattleLog, updateBattleLog, deleteBattleLog } = useBattleLogs();

  useEffect(() => {
    if (!enabled || !user?.id || !needsBattleLogRealtime(pathname)) return;

    let active = true;
    const supabase = createClient();
    const channel = supabase
      .channel(`battle-logs-changes:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'logs',
          filter: `user=eq.${user.id}`,
        },
        (payload) => {
          if (!active) return;
          if (payload.eventType !== 'DELETE' && payload.new?.user !== user.id) return;
          if (payload.eventType === 'INSERT' && payload.new) {
            addBattleLog(payload.new as BattleLog);
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const log = payload.new as BattleLog;
            updateBattleLog(log.id, log);
          } else if (payload.eventType === 'DELETE' && payload.old) {
            deleteBattleLog((payload.old as BattleLog).id);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [enabled, pathname, user?.id, addBattleLog, updateBattleLog, deleteBattleLog]);

  return <>{children}</>;
}
