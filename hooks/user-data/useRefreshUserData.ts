'use client';

import { useRecoilCallback } from 'recoil';
import { type UserData, userAtom, userDataAtom } from '@/app/recoil/atoms/user';

// Use the row returned by the write. Another preference may have changed in flight.
export function useRefreshUserData() {
  return useRecoilCallback(({ snapshot, set }) =>
    (row: UserData, field: 'avatar' | 'preferred_games') => {
      if (snapshot.getLoadable(userAtom).getValue()?.id !== row.id) return false;
      set(userDataAtom, current => current?.id === row.id
        ? { ...current, [field]: row[field] }
        : row);
      return true;
    }, []);
}
