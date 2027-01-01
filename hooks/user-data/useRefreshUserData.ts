'use client';

import { createContext, useContext } from 'react';

export const RefreshUserData = createContext<((userId: string) => Promise<void>) | null>(null);

export function useRefreshUserData() {
  const refresh = useContext(RefreshUserData);
  if (!refresh) throw new Error('Profile refresh requires ClientAuthProvider');
  return refresh;
}
