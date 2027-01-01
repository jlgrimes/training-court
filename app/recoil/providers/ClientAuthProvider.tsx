'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRecoilTransaction_UNSTABLE, useRecoilValue, useSetRecoilState } from 'recoil';
import { SWRConfig } from 'swr';
import type { Session } from '@supabase/supabase-js';
import {
  type UserData, authLoadingAtom, isAuthenticatedAtom, sessionAtom, userAtom, userProfileAtom,
  userDataAtom, userDataLoadingAtom, recoveryAtom, sessionRetryAtom,
} from '../atoms/user';
import {
  battleLogsAtom, selectedBattleLogAtom, battleLogsFilterAtom, battleLogsPageAtom,
} from '../atoms/battle-logs';
import { rawMatchupsAtom, decklistFilterAtom, detailDeckAtom } from '@/components/premium/matchups/recoil-matchups/deckMatchupAtom';
import { createClient } from '@/utils/supabase/client';
import { identifyAnalyticsUser } from '@/lib/analytics';
import { RefreshUserData } from '@/hooks/user-data/useRefreshUserData';
import { withDeadline } from '@/lib/with-deadline';

const cache = { provider: () => new Map() };

export function ClientAuthProvider({ children }: { children?: ReactNode }) {
  const attempt = useRecoilValue(sessionRetryAtom);
  const setRecovery = useSetRecoilState(recoveryAtom);
  const [cacheVersion, setCacheVersion] = useState(0);
  const refresh = useRef(async (_id: string) => {});
  const refreshProfile = useCallback((id: string) => refresh.current(id), []);

  const publish = useRecoilTransaction_UNSTABLE(({ get, set, reset }) =>
    (session: Session | null) => {
      const user = session?.user ?? null;
      if (!user || get(userAtom)?.id !== user.id) {
        reset(rawMatchupsAtom);
        reset(decklistFilterAtom);
        reset(detailDeckAtom);
        reset(userProfileAtom);
        reset(userDataAtom);
        reset(battleLogsAtom);
        reset(selectedBattleLogAtom);
        reset(battleLogsFilterAtom);
        reset(battleLogsPageAtom);
        set(userDataLoadingAtom, !!user);
        set(recoveryAtom, null);
      }
      set(userAtom, user);
      set(sessionAtom, session?.access_token ?? null);
      set(isAuthenticatedAtom, !!user);
      set(authLoadingAtom, false);
    }, []);

  const finishProfile = useRecoilTransaction_UNSTABLE(({ get, set }) =>
    (id: string, data: UserData | null, failed: boolean) => {
      if (get(userAtom)?.id !== id) return;
      if (!failed) set(userDataAtom, data);
      set(userDataLoadingAtom, false);
      set(recoveryAtom, failed ? 'profile' : null);
    }, []);

  useEffect(() => {
    let active = true;
    let settled = false;
    let owner: string | undefined;
    let version = 0;
    let token: string | undefined;
    let profileRequest: AbortController | undefined;
    let unsubscribe: (() => void) | undefined;
    const timer = setTimeout(() => {
      if (!settled) setRecovery('session');
    }, 10000);

    const loadProfile = async (id: string) => {
      if (!active || owner !== id) return;
      profileRequest?.abort();
      const request = new AbortController();
      const isCurrent = () => active && request === profileRequest;
      profileRequest = request;
      try {
        const { data, error } = await withDeadline(12000, signal =>
          createClient().from('user data').select('*').eq('id', id)
            .abortSignal(signal).maybeSingle(), request
        );
        if (error || (data && data.id !== id)) throw new Error('Profile unavailable');
        if (isCurrent()) finishProfile(id, data, false);
      } catch {
        if (isCurrent()) finishProfile(id, null, true);
      } finally {
        if (request === profileRequest) profileRequest = undefined;
      }
    };
    refresh.current = loadProfile;

    const apply = (session: Session | null) => {
      if (!active) return;
      ++version;
      settled = true;
      clearTimeout(timer);
      const id = session?.user.id;
      const changedIdentity = owner !== id;
      const rotatedDuringRead = profileRequest && token !== session?.access_token;
      token = session?.access_token;
      // Discard cached detail keys and component state when leaving an account.
      if (changedIdentity && owner) setCacheVersion(value => value + 1);
      owner = id;
      publish(session);
      if (changedIdentity || rotatedDuringRead) {
        profileRequest?.abort();
        profileRequest = undefined;
        // Supabase holds its auth lock while invoking the listener.
        if (id) queueMicrotask(() => {
          if (!profileRequest) void loadProfile(id);
        });
      }
      identifyAnalyticsUser(id ?? null);
    };

    // A suspended tab can miss a sign-out broadcast. An event received
    // during this check always takes precedence over its snapshot.
    const restore = async () => {
      const read = ++version;
      try {
        const { data, error } = await createClient().auth.getSession();
        if (!error && read === version) apply(data.session);
      } catch {
        // Keep the last known session. Startup still has its recovery timer.
      }
    };
    const resume = () => {
      if (document.visibilityState === 'visible') void restore();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) resume();
    };
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', resume);
    void restore();

    try {
      const { auth } = createClient();
      const { data } = auth.onAuthStateChange((event, session) => {
        // Supabase can emit a null INITIAL_SESSION when restoration fails.
        if (event === 'INITIAL_SESSION' && (settled || !session)) return;
        apply(session);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      // A successful getSession can still settle startup.
    }

    return () => {
      active = false;
      profileRequest?.abort();
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', resume);
      clearTimeout(timer);
      unsubscribe?.();
    };
  }, [attempt, publish, finishProfile, setRecovery]);

  return (
    <RefreshUserData.Provider value={refreshProfile}>
      <SWRConfig key={cacheVersion} value={cache}>{children}</SWRConfig>
    </RefreshUserData.Provider>
  );
}
