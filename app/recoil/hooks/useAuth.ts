'use client';

import { useRecoilValue } from 'recoil';
import {
  userAtom,
  userProfileAtom,
  sessionAtom,
  isAuthenticatedAtom,
  authLoadingAtom,
} from '../atoms/user';
import {
  isPremiumUserSelector,
  isAdminUserSelector,
  userDisplayNameSelector,
} from '../selectors/user';

export function useAuth() {
  const user = useRecoilValue(userAtom);
  const userProfile = useRecoilValue(userProfileAtom);
  const session = useRecoilValue(sessionAtom);
  const isAuthenticated = useRecoilValue(isAuthenticatedAtom);
  const authLoading = useRecoilValue(authLoadingAtom);
  const isPremium = useRecoilValue(isPremiumUserSelector);
  const isAdmin = useRecoilValue(isAdminUserSelector);
  const displayName = useRecoilValue(userDisplayNameSelector);

  return {
    user,
    userProfile,
    session,
    isAuthenticated,
    authLoading,
    isPremium,
    isAdmin,
    displayName,
  };
}