'use client';

import { useRecoilTransaction_UNSTABLE } from 'recoil';
import { battleLogsAtom, type BattleLogListRecord } from '@/app/recoil/atoms/battle-logs';
import { userAtom } from '@/app/recoil/atoms/user';

type Rows = BattleLogListRecord[];

// Import callbacks can finish after their page and account have changed.
export function useOwnedLogWriter(userId?: string) {
  return useRecoilTransaction_UNSTABLE(({ get, set }) =>
    (update: Rows | ((rows: Rows) => Rows)) => {
      if (!userId || get(userAtom)?.id !== userId) return;
      const previous = get(battleLogsAtom);
      const rows = typeof update === 'function' ? update(previous) : update;
      if (rows !== previous) set(battleLogsAtom, rows.filter(row => row.user === userId));
    }, [userId]);
}
