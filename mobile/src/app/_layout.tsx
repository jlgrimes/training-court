import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, useIsRestoring, useQueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthProvider, useAuth } from '@/auth/auth-provider';
import { useMobileAnalytics } from '@/lib/use-mobile-analytics';
import { shouldSaveQuery, useRefreshPokedexOnLaunch } from '@/features/deck-picker/pokedex';
import { UpdateChecker } from '@/features/app-update';
import { usesPagedLogs } from '@/data/paging';
import { logPagesQuery } from '@/data/queries';
import { fontAssets, radius, useTheme } from '@/ui';

void SplashScreen.preventAutoHideAsync();

const DAY = 86_400_000;
// gcTime must cover the persisted age, or restored queries are dropped right away.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: 7 * DAY, retry: 1 } } });
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'tc.query-cache.v1', throttleTime: 1000 });
/** Longest the splash waits for the first screen's data on a cold start with no cache. */
const FIRST_DATA_TIMEOUT = 2500;
const PAGED_LOGS = usesPagedLogs();
/**
 * Android: once the splash has hidden, keep the navigator mounted. A sign-in then lands on the
 * logs screen's loading view while data loads, instead of an empty window (RootNavigator used to
 * return null until the new user's logs arrived). iOS keeps its current behavior.
 */
const KEEP_MOUNTED_AFTER_LAUNCH = Platform.OS === 'android';

/**
 * Keeps the splash up until the first screen (Battle Logs) has data: restored from the persisted
 * cache (instant, refreshed in the background) or fetched during the splash on a cold start.
 */
function useFirstScreenReady() {
  const { ready, userId, isDemo, source } = useAuth();
  const restoring = useIsRestoring();
  const client = useQueryClient();
  const [fetched, setDone] = useState(false);
  const scope = [isDemo ? 'demo' : 'live', userId] as const;
  const logsKey = PAGED_LOGS ? logPagesQuery(scope, source, userId).queryKey : [...scope, 'logs'];
  const cached = !restoring && !!userId && client.getQueryData(logsKey) !== undefined;
  const done = fetched || (ready && !restoring && (!userId || cached));
  useEffect(() => {
    if (!ready || restoring || !userId) return;
    // Start the first screens' fetches during the splash (Android: just the first page of logs).
    const first = PAGED_LOGS ? client.prefetchInfiniteQuery(logPagesQuery(scope, source, userId)) : client.prefetchQuery({ queryKey: [...scope, 'logs'], queryFn: () => source.listLogs(userId) });
    void client.prefetchQuery({ queryKey: [...scope, 'user-data'], queryFn: () => source.getUserData(userId) });
    void client.prefetchQuery({ queryKey: [...scope, 'tournaments', 'ptcg'], queryFn: () => source.listTournaments(userId, 'ptcg') });
    const timer = setTimeout(() => setDone(true), FIRST_DATA_TIMEOUT);
    void first.finally(() => {
      clearTimeout(timer);
      setDone(true);
    });
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, restoring, userId, isDemo, source, client]);
  return done;
}

function RootNavigator() {
  const auth = useAuth();
  const { ready, userId } = auth;
  const path = usePathname();
  useMobileAnalytics(auth, path);
  const { dark, colors } = useTheme();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const fontsReady = fontsLoaded || !!fontError;
  const dataReady = useFirstScreenReady();
  const [launched, setLaunched] = useState(false);
  const firstScreenReady = ready && fontsReady && dataReady;
  useRefreshPokedexOnLaunch(firstScreenReady || launched);

  // Latch "launched" during render (React's adjust-state-on-change pattern), not in an effect.
  if (KEEP_MOUNTED_AFTER_LAUNCH && firstScreenReady && !launched) setLaunched(true);

  useEffect(() => {
    if (firstScreenReady) void SplashScreen.hideAsync();
  }, [firstScreenReady]);

  if (!firstScreenReady && !launched) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.border } };
  const sheet = (detents: number[]) => ({ presentation: 'formSheet' as const, sheetAllowedDetents: detents, sheetGrabberVisible: false, sheetCornerRadius: radius.xl, contentStyle: { backgroundColor: colors.background } });

  return (
    <ThemeProvider value={navTheme}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!!userId}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="import-log" options={sheet([0.62, 1])} />
          <Stack.Screen name="deck-picker" options={sheet([0.75, 1])} />
          <Stack.Screen name="log-decks" options={sheet([0.5, 1])} />
          <Stack.Screen name="tournament-edit" options={sheet([1])} />
          {/* One height only: at full height the folded iPhone Duo's camera and clock cover Save. */}
          <Stack.Screen name="round-edit" options={sheet([0.7])} />
          <Stack.Screen name="notes-edit" options={sheet([1])} />
          <Stack.Screen name="name-edit" options={sheet([0.6, 1])} />
          <Stack.Screen name="avatar-picker" options={sheet([0.7])} />
          <Stack.Screen name="wrapped" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
        </Stack.Protected>
        <Stack.Protected guard={!userId}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      <UpdateChecker />
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * DAY, buster: 'b4', dehydrateOptions: { shouldDehydrateQuery: shouldSaveQuery } }}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}
