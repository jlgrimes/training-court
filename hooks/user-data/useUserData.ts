'use client'

import { useRecoilValue } from 'recoil';
import { recoveryAtom, userDataAtom, userDataLoadingAtom } from '@/app/recoil/atoms/user';

export function useUserData(userId: string | undefined) {
  const userData = useRecoilValue(userDataAtom);
  const isLoading = useRecoilValue(userDataLoadingAtom);

  const error = useRecoilValue(recoveryAtom) === 'profile' ? 'profile' : null;

  // Only return data if it matches the requested userId
  const data = userData?.id === userId ? userData : undefined;

  return {
    data,
    isLoading,
    error
  }
}
