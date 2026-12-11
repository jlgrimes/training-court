import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-provider';
import { env, isSupabaseConfigured } from '@/lib/env';
import { Button, DeckSprites, GlassSurface, haptics, radius, space, Text, TextField, useTheme, type TextFieldHandle } from '@/ui';
import { t } from '@/i18n';

export default function SignInScreen() {
  const { signIn, startDemo } = useAuth();
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextFieldHandle>(null);

  const submit = async () => {
    if (!email || !password) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      haptics.success();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={dark ? ['#1B1F5C', '#0B0B12', colors.background] : ['#C9CFFF', '#EEF0FF', colors.background]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24, paddingLeft: insets.left + space.xl, paddingRight: insets.right + space.xl }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={styles.inner}>
            <View style={styles.spriteRow}>
              <DeckSprites archetype="dragapult" size={72} />
              <DeckSprites archetype="gardevoir" size={72} />
              <DeckSprites archetype="charizard" size={72} />
            </View>
            <Text variant="largeTitle" style={styles.center}>
              Training Court
            </Text>
            <Text variant="body" tone="secondary" style={[styles.center, styles.tagline]}>
              Your Pokémon TCG battle logs and tournaments, in your pocket.
            </Text>

            <GlassSurface style={styles.card}>
              {!isSupabaseConfigured ? (
                <Text variant="footnote" tone="loss">
                  Supabase isn't configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.local.
                </Text>
              ) : null}
              <TextField
                label={t('auth.email', 'Email')}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                placeholder="you@example.com"
                testID="sign-in-email"
              />
              <TextField
                ref={passwordRef}
                label={t('auth.password', 'Password')}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                placeholder="••••••••"
                testID="sign-in-password"
              />
              {error ? (
                <Text variant="footnote" tone="loss">
                  {error}
                </Text>
              ) : null}
              <Button title={t('auth.signIn', 'Sign in')} size="lg" loading={busy} disabled={!email || !password} onPress={submit} testID="sign-in-submit" />
            </GlassSurface>

            <Button title="New here? Create an account" variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(env.webUrl)} />
            {__DEV__ ? <Button title="Explore demo data" variant="glass" onPress={startDemo} testID="sign-in-demo" /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1 },
  inner: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: space.md },
  spriteRow: { flexDirection: 'row', justifyContent: 'center', gap: space.xs, marginBottom: space.sm },
  center: { textAlign: 'center' },
  tagline: { marginBottom: space.lg },
  card: { padding: space.xl, gap: space.lg, borderRadius: radius.xl, borderCurve: 'continuous' },
});
