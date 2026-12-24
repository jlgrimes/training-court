'use client';

import { useEffect, useRef } from 'react';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { trackEvent } from '@/lib/analytics';
import { RETURN_AFTER_MS } from '../../packages/core/src/analytics/events';

const OPENED_KEY = 'tc-analytics-opened';

/** Some saves reload the page, so remember the open for as long as this tab lives. */
function isFirstOpen(userId: string) {
  try {
    if (window.sessionStorage.getItem(OPENED_KEY) === userId) return false;
    window.sessionStorage.setItem(OPENED_KEY, userId);
  } catch {
    // Storage is blocked: count the page load.
  }
  return true;
}

/** Opens and returns, named like the app's. Vercel Analytics counts the page views. */
export function VisitAnalytics() {
  const userId = useRecoilValue(userAtom)?.id;
  const openedFor = useRef<string>();

  useEffect(() => {
    if (openedFor.current === userId) return;
    openedFor.current = userId;
    if (userId && isFirstOpen(userId)) trackEvent('app_opened', { userId });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let hiddenAt = document.hidden ? Date.now() : null;
    const onChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= RETURN_AFTER_MS) trackEvent('app_foregrounded', { userId });
      hiddenAt = null;
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [userId]);

  return null;
}
