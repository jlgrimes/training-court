/**
 * renderApp(): mounts the real providers (AuthProvider, React Query) and the real route screens,
 * driven by the test navigator in test/nav.ts. The Supabase layer is the in-memory fake.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { useSyncExternalStore, type ComponentType } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import LogsScreen from '@/app/(tabs)/(logs)/index';
import LogDetailScreen from '@/app/(tabs)/(logs)/logs/[id]';
import ProfileScreen from '@/app/(tabs)/profile/index';
import DeckStatsScreen from '@/app/(tabs)/stats/[deck]';
import StatsScreen from '@/app/(tabs)/stats/index';
import TournamentsScreen from '@/app/(tabs)/tournaments/index';
import TournamentScreen from '@/app/(tabs)/tournaments/[id]';
import DeckPickerScreen from '@/app/deck-picker';
import ImportLogScreen from '@/app/import-log';
import LogDecksScreen from '@/app/log-decks';
import AvatarPickerScreen from '@/app/avatar-picker';
import NameEditScreen from '@/app/name-edit';
import NotesEditScreen from '@/app/notes-edit';
import RoundEditScreen from '@/app/round-edit';
import SignInScreen from '@/app/sign-in';
import TournamentEditScreen from '@/app/tournament-edit';
import WrappedScreen from '@/app/wrapped';
import { AuthProvider, useAuth } from '@/auth/auth-provider';

import { fake } from './fake-supabase';
import { ParamsContext } from './mocks/expo-router';
import { nav, type Entry } from './nav';

export const routes: Record<string, ComponentType> = {
  '/': LogsScreen,
  '/logs/[id]': LogDetailScreen,
  '/tournaments': TournamentsScreen,
  '/tournaments/[id]': TournamentScreen,
  '/profile': ProfileScreen,
  '/stats': StatsScreen,
  '/stats/[deck]': DeckStatsScreen,
  '/avatar-picker': AvatarPickerScreen,
  '/name-edit': NameEditScreen,
  '/notes-edit': NotesEditScreen,
  '/import-log': ImportLogScreen,
  '/deck-picker': DeckPickerScreen,
  '/log-decks': LogDecksScreen,
  '/tournament-edit': TournamentEditScreen,
  '/round-edit': RoundEditScreen,
  '/wrapped': WrappedScreen,
};

function Navigator() {
  const stack = useSyncExternalStore(nav.subscribe, () => nav.stack);
  const { ready, userId } = useAuth();
  if (!ready) return null;
  // Same guard as app/_layout.tsx (Stack.Protected): signed out -> sign-in only.
  if (!userId) return <SignInScreen />;
  // Like a native stack, screens under the top one stay mounted (keeping their state) but hidden;
  // Testing Library skips display:none trees, so queries only see the top screen.
  return (
    <>
      {stack.map((entry, i) => {
        const Screen = routes[entry.pathname];
        if (!Screen) throw new Error('No test route for ' + entry.pathname);
        return (
          <View key={i + entry.pathname} style={i === stack.length - 1 ? { flex: 1 } : { display: 'none' }}>
            <ParamsContext.Provider value={entry.params}>
              <Screen />
            </ParamsContext.Provider>
          </View>
        );
      })}
    </>
  );
}

export const USER = { id: 'user-1', email: 'ash@example.com' };

/** Sign the fake in as USER (with a "user data" row) unless signedIn is false. */
export async function renderApp(start: Entry | string = '/', opts: { signedIn?: boolean; screenName?: string | null } = {}) {
  if (opts.signedIn !== false) {
    fake.signInAs(USER);
    if (!fake.rows('user data').some((u) => u.id === USER.id)) fake.seed('user data', [{ id: USER.id, live_screen_name: opts.screenName === undefined ? null : opts.screenName, avatar: null }]);
  }
  nav.reset(typeof start === 'string' ? { pathname: start, params: {} } : start);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
  const utils = await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={client}>
        <AuthProvider>
          <Navigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  return { ...utils, client };
}
