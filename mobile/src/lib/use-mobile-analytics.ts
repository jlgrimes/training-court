import { RETURN_AFTER_MS } from '@training-court/core';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { track, type Scope } from './analytics';
import { takeUpdateRestart } from './update-restart';

/** Routes that slide over the current screen (app/_layout.tsx). Closing one is not a new view of what's under it. */
export const SHEETS = ['/import-log', '/deck-picker', '/log-decks', '/tournament-edit', '/round-edit', '/notes-edit', '/name-edit', '/wrapped'];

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
  // The last full screen, and the sheets open over it (the deck picker opens over the round editor).
  const screen = useRef('');
  const sheets = useRef<string[]>([]);
  // Null until we know whether this launch is the app restarting into an update.
  const [restarted, setRestarted] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void takeUpdateRestart().then(value => { if (alive) setRestarted(value); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready || isDemo || !userId) {
      previous.current = ready && !isDemo ? null : undefined;
      screen.current = '';
      sheets.current = [];
      return;
    }
    if (restarted === null) return;
    const scope: Scope = ['live', userId];
    if (previous.current !== userId) {
      screen.current = '';
      sheets.current = [];
      if (previous.current === undefined && restarted) {
        // The open and this first screen were counted just before the restart.
        screen.current = path;
      } else {
        if (previous.current === null) track(scope, 'sign_in_completed');
        track(scope, 'app_opened');
      }
      previous.current = userId;
    }

    if (SHEETS.includes(path)) {
      const open = sheets.current.indexOf(path);
      if (open >= 0) {
        sheets.current = sheets.current.slice(0, open + 1);
        return;
      }
      sheets.current = [...sheets.current, path];
    } else {
      sheets.current = [];
      if (path === screen.current) return;
      screen.current = path;
    }
    const event = screenEvent(path);
    if (event) track(scope, event);
  }, [ready, userId, isDemo, path, restarted]);

  useEffect(() => {
    if (!ready || isDemo || !userId) return;
    let awaySince = AppState.currentState === 'background' ? Date.now() : null;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') awaySince = Date.now();
      if (state === 'active' && awaySince !== null) {
        if (Date.now() - awaySince >= RETURN_AFTER_MS) track(['live', userId], 'app_foregrounded');
        awaySince = null;
      }
    });
    return () => subscription.remove();
  }, [ready, userId, isDemo]);
}
