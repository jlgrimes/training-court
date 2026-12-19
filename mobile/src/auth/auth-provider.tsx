import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { LogBox } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { demoSource, DEMO_USER_ID } from '@/data/demo-source';
import { supabaseSource } from '@/data/supabase-source';
import type { DataSource } from '@/data/types';
import { supabase } from '@/lib/supabase';

/** Demo/sample data is a dev-build tool (simulator screenshots, design work). Release builds never expose it. */
// EXPO_PUBLIC_TC_DEMO=1 is set only for local simulator screenshot builds (release JS); store and device builds never set it.
const DEMO_ALLOWED = __DEV__ || process.env.EXPO_PUBLIC_TC_DEMO === '1';

type AuthState = {
  ready: boolean;
  userId: string | null;
  email: string | null;
  isDemo: boolean;
  source: DataSource;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  startDemo: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const url = Linking.useLinkingURL();
  const demoLink = DEMO_ALLOWED && !!url && /[?&]demo=1/.test(url);
  const [lastUrl, setLastUrl] = useState(url);
  const [demoState, setIsDemo] = useState(demoLink);
  // Demo data can never be turned on in a release build.
  const isDemo = DEMO_ALLOWED && demoState;

  // Consume each new link once so signing out while the URL is unchanged still works.
  if (url !== lastUrl) {
    setLastUrl(url);
    if (demoLink) setIsDemo(true);
  }

  // Dev builds only: trainingcourt://?demo=1 opens the demo data (used for simulator screenshots).
  useEffect(() => {
    if (demoLink) {
      // Screenshot mode: keep dev-only LogBox/debugger banners out of the frame.
      LogBox.ignoreAllLogs(true);
    }
  }, [demoLink]);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null))
      .finally(() => setReady(true));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    if (isDemo) {
      setIsDemo(false);
      return;
    }
    await supabase.auth.signOut();
  }, [isDemo]);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      userId: isDemo ? DEMO_USER_ID : (session?.user.id ?? null),
      email: isDemo ? 'demo@trainingcourt.app' : (session?.user.email ?? null),
      isDemo,
      source: isDemo ? demoSource : supabaseSource,
      signIn,
      signOut,
      startDemo: () => {
        if (DEMO_ALLOWED) setIsDemo(true);
      },
    }),
    [ready, session, isDemo, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
