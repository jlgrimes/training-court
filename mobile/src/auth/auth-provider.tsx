import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { demoSource, DEMO_USER_ID } from '@/data/demo-source';
import { supabaseSource } from '@/data/supabase-source';
import type { DataSource } from '@/data/types';
import { supabase } from '@/lib/supabase';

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
  const [isDemo, setIsDemo] = useState(false);
  const url = Linking.useLinkingURL();

  // Dev builds only: trainingcourt://?demo=1 opens the demo data (used for simulator screenshots).
  useEffect(() => {
    if (__DEV__ && url && /[?&]demo=1/.test(url)) setIsDemo(true);
  }, [url]);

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
      startDemo: () => setIsDemo(true),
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
