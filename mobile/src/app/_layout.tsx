import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, useIsRestoring, useQueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthProvider, useAuth } from '@/auth/auth-provider';
import { fontAssets, radius, useTheme } from '@/ui';

void SplashScreen.preventAutoHideAsync();

const DAY = 86_400_000;
// gcTime must cover the persisted age, or restored queries are dropped right away.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: 7 * DAY, retry: 1 } } });
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'tc.query-cache.v1', throttleTime: 1000 });
/** Longest the splash waits for the first screen's data on a cold start with no cache. */
const FIRST_DATA_TIMEOUT = 2500;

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
  const cached = !restoring && !!userId && client.getQueryData([...scope, 'logs']) !== undefined;
  const done = fetched || (ready && !restoring && (!userId || cached));
  useEffect(() => {
    if (!ready || restoring || !userId) return;
    const logsKey = [...scope, 'logs'];
    // Start the first screens' fetches during the splash.
    const first = client.prefetchQuery({ queryKey: logsKey, queryFn: () => source.listLogs(userId) });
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
  const { ready, userId } = useAuth();
  const { dark, colors } = useTheme();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const fontsReady = fontsLoaded || !!fontError;
  const dataReady = useFirstScreenReady();

  useEffect(() => {
    if (ready && fontsReady && dataReady) void SplashScreen.hideAsync();
  }, [ready, fontsReady, dataReady]);

  if (!ready || !fontsReady || !dataReady) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.border } };
  const sheet = (detents: number[]) => ({ presentation: 'formSheet' as const, sheetAllowedDetents: detents, sheetGrabberVisible: true, sheetCornerRadius: radius.xl, contentStyle: { backgroundColor: colors.background } });

  return (
    <ThemeProvider value={navTheme}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!!userId}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="import-log" options={sheet([0.62, 1])} />
          <Stack.Screen name="deck-picker" options={sheet([0.75, 1])} />
          <Stack.Screen name="log-decks" options={sheet([0.5, 1])} />
          <Stack.Screen name="tournament-edit" options={sheet([1])} />
          <Stack.Screen name="round-edit" options={sheet([0.7, 1])} />
        </Stack.Protected>
        <Stack.Protected guard={!userId}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * DAY, buster: 'b4' }}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}
