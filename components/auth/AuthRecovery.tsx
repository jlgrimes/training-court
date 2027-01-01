'use client';

import { useCallback, useEffect, useState } from 'react';
import { T } from 'gt-react';
import { useRecoilState, useRecoilValue, useSetRecoilState } from 'recoil';
import { recoveryAtom, sessionRetryAtom, userAtom } from '@/app/recoil/atoms/user';
import { useRefreshUserData } from '@/hooks/user-data/useRefreshUserData';
import { Button } from '@/components/ui/button';

export function AuthRecovery() {
  const [failure, setFailure] = useRecoilState(recoveryAtom);
  const retrySession = useSetRecoilState(sessionRetryAtom);
  const user = useRecoilValue(userAtom);
  const refresh = useRefreshUserData();
  const [pending, setPending] = useState(false);

  const retry = useCallback(async () => {
    if (!failure || pending) return;
    if (failure === 'session') {
      setFailure(null);
      retrySession(n => n + 1);
    } else if (user) {
      setPending(true);
      await refresh(user.id);
      setPending(false);
    }
  }, [failure, pending, refresh, retrySession, setFailure, user]);

  useEffect(() => {
    if (!failure) return;
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failure, retry]);

  if (!failure) return null;

  return (
    <div role="alert" className="mx-auto my-8 flex max-w-md flex-col gap-4 rounded-lg border p-6">
      {failure === 'session'
        ? <T id="auth.restoreError">We couldn't restore your session.</T>
        : <T id="auth.profileError">We couldn't load your profile.</T>}
      <div className="flex gap-2">
        <Button disabled={pending} onClick={retry}><T id="common.retry">Try again</T></Button>
        {failure === 'session' && (
          <Button variant="outline" asChild>
            <a href="/login?recover=1"><T id="auth.signIn">Sign In</T></a>
          </Button>
        )}
      </div>
    </div>
  );
}
