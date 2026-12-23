import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { track, type Scope } from './analytics';

function screenEvent(path: string) {
  switch (path) {
    case '/': return 'battle_logs_viewed';
    case '/tournaments': return 'tournaments_viewed';
    case '/stats': return 'stats_viewed';
    case '/profile': return 'profile_viewed';
    case '/import-log': return 'log_import_opened';
    case '/tournament-edit': return 'tournament_editor_opened';
    case '/round-edit': return 'round_editor_opened';
  }
  if (path.startsWith('/tournaments/')) return 'tournament_viewed';
  if (path.startsWith('/logs/')) return 'battle_log_viewed';
  if (path.startsWith('/stats/')) return 'deck_stats_viewed';
}

type Session = { ready: boolean; userId: string | null; isDemo: boolean };

export function useMobileAnalytics({ ready, userId, isDemo }: Session, path: string) {
  // Undefined means auth has never settled. Null means we actually observed sign-out.
  const previous = useRef<string | null | undefined>(undefined);
  const lastPath = useRef('');
  useEffect(() => {
    if (!ready || isDemo || !userId) {
      previous.current = ready && !isDemo ? null : undefined;
      lastPath.current = '';
      return;
    }
    const scope: Scope = ['live', userId];
    if (previous.current !== userId) {
      if (previous.current === null) track(scope, 'sign_in_completed');
      track(scope, 'app_opened');
      previous.current = userId;
      lastPath.current = '';
    }
    const event = screenEvent(path);
    if (event && path !== lastPath.current) track(scope, event);
    lastPath.current = path;
  }, [ready, userId, isDemo, path]);

  useEffect(() => {
    if (!ready || isDemo || !userId) return;
    let background = AppState.currentState === 'background';
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') background = true;
      if (state === 'active' && background) {
        background = false;
        track(['live', userId], 'app_foregrounded');
      }
    });
    return () => subscription.remove();
  }, [ready, userId, isDemo]);
}
