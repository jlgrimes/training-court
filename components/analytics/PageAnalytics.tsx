'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { trackEvent } from '@/lib/analytics';
import { getPageEvent } from './page-event';

const OPENED_KEY = 'tc-analytics-opened';
/** Flicking between tabs isn't coming back. Half an hour away is. */
const AWAY_MS = 30 * 60 * 1000;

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

/** Opens, returns and page views, named like the app's. */
export function PageAnalytics() {
  const userId = useRecoilValue(userAtom)?.id;
  const pathname = usePathname();
  const openedFor = useRef<string>();
  const lastView = useRef('');

  useEffect(() => {
    if (!userId) {
      openedFor.current = undefined;
      lastView.current = '';
      return;
    }
    if (openedFor.current !== userId) {
      openedFor.current = userId;
      lastView.current = '';
      if (isFirstOpen(userId)) trackEvent('app_opened', { userId });
    }
    if (pathname === lastView.current) return;
    lastView.current = pathname;
    const page = getPageEvent(pathname);
    if (page) trackEvent(page.event, { userId, game: page.game });
  }, [userId, pathname]);

  useEffect(() => {
    if (!userId) return;
    let hiddenAt = document.hidden ? Date.now() : null;
    const onChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS) trackEvent('app_foregrounded', { userId });
      hiddenAt = null;
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [userId]);

  return null;
}
