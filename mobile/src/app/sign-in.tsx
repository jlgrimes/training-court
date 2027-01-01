import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-provider';
import { env, isSupabaseConfigured } from '@/lib/env';
import { Button, GlassSurface, haptics, PixelSprite, radius, size, space, spriteUrl, Text, TextField, useTheme, Wordmark, type TextFieldHandle } from '@/ui';
import { t } from '@/i18n';

export default function SignInScreen() {
  const { signIn, startDemo } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextFieldHandle>(null);
  const scrollEnd = useRef<() => void>(undefined);

  // Keep the Sign in button visible: when the keyboard opens or an error line appears below the
  // fields, scroll to the bottom of the form (Android's edge-to-edge window doesn't resize for the IME).
  const scrollToEnd = () => setTimeout(() => scrollEnd.current?.(), 60);
  useEffect(() => {
    const sub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', scrollToEnd);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (error) scrollToEnd();
  }, [error]);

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
        colors={[colors.heroFrom, colors.heroTo, colors.background]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView ref={(node) => { scrollEnd.current = () => node?.scrollToEnd({ animated: true }); }} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space.huge, paddingBottom: insets.bottom + space.xxl, paddingLeft: insets.left + space.xl, paddingRight: insets.right + space.xl }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={styles.inner}>
            <Wordmark hero />
            <Text variant="body" tone="secondary" align="center">
              {t('mobile.auth.tagline', 'Battle logs and tournaments for Pokémon TCG.')}
            </Text>
            <View style={styles.spriteRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {HERO_SPRITES.map((s) => (
                <PixelSprite key={s} uri={spriteUrl(s)} size={size.sprite.lg} />
              ))}
            </View>

            <GlassSurface style={styles.card}>
              {!isSupabaseConfigured ? (
                <Text variant="footnote" tone="loss">
                  {"Supabase isn't configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.local."}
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

            <Button title={t('auth.forgotPasswordPrompt', 'Forgot Password?')} variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/forgot-password`)} testID="sign-in-forgot-password" />
            <Button title={t('mobile.auth.createAccount', 'New here? Create an account')} variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(env.webUrl)} />
            {__DEV__ ? <Button title="Explore demo data" variant="glass" onPress={startDemo} testID="sign-in-demo" /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const HERO_SPRITES = ['dragapult', 'gardevoir', 'charizard'];

const styles = StyleSheet.create({
  scroll: { flexGrow: 1 },
  inner: { width: '100%', maxWidth: size.formMaxWidth, alignSelf: 'center', gap: space.md },
  spriteRow: { flexDirection: 'row', justifyContent: 'center', gap: space.sm, marginVertical: space.sm },
  card: { padding: space.xl, gap: space.lg, borderRadius: radius.xl, borderCurve: 'continuous' },
});
