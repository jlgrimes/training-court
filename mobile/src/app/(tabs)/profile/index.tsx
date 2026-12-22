import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { useFlag, useName, useUserData } from '@/data/queries';
import { Screen } from '@/features/screen';
import { t } from '@/i18n';
import { env } from '@/lib/env';
import { versionLabel } from '@/lib/version-label';
import { Card, haptics, ListRow, PixelSprite, SectionHeader, size, space, Text, useTheme } from '@/ui';

const web = (path: string) => env.webUrl.replace(/\/$/, '') + path;
const open = (url: string) => void WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });

/** Same path rule as the website's getAvatarSrc (public/assets/trainers/<file>). */
export function avatarUrl(file: string) {
  const src = file.replace(/\\/g, '/');
  if (/^https?:\/\//i.test(src)) return src;
  return web(src.startsWith('/') ? src : '/assets/trainers/' + src);
}

export default function ProfileScreen() {
  const { email, isDemo, signOut, source } = useAuth();
  const user = useUserData();
  // Only TC Wrapped uses the name, so only ask players who have it.
  const asksName = useFlag('tc-wrapped').on;
  const ownName = useName(asksName);
  const { colors } = useTheme();
  const [deleting, setDeleting] = useState(false);
  const name = user.data?.live_screen_name;
  const avatar = user.data?.avatar;
  const initial = (name || email || '?').slice(0, 1).toUpperCase();

  const deleteAccount = () => {
    haptics.tap();
    Alert.alert(t('mobile.profile.deleteTitle', 'Delete your account?'), t('mobile.profile.deleteMessage', 'This removes your sign-in and profile from Training Court and signs you out on every device. This cannot be undone.'), [
      { text: t('common.cancel', 'Cancel'), style: 'cancel' },
      {
        text: t('mobile.profile.deleteAccount', 'Delete account'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await source.deleteAccount();
            haptics.success();
            await signOut();
          } catch (e) {
            haptics.error();
            Alert.alert(t('mobile.profile.deleteError', 'Could not delete your account'), e instanceof Error ? e.message : String(e));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <View style={styles.hero}>
        {avatar ? (
          <View style={[styles.avatar, { backgroundColor: colors.surfaceMuted }]} accessibilityLabel={t('mobile.profile.avatar', 'Your trainer avatar')}>
            <PixelSprite uri={avatarUrl(avatar)} size={size.avatar.lg} />
          </View>
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
            <Text variant="title1" tone="onAccent" weight="black">
              {initial}
            </Text>
          </View>
        )}
        <Text variant="title2" align="center">
          {name || t('mobile.profile.trainer', 'Trainer')}
        </Text>
        <Text variant="subhead" tone="secondary" align="center">
          {isDemo ? t('mobile.profile.demoMode', 'Demo mode · sample data') : email}
        </Text>
      </View>

      <SectionHeader title={t('preferences.tabs.account', 'Account')} />
      <Card padded={false}>
        {asksName ? <ListRow label={t('mobile.profile.name', 'Name')} value={ownName.data || t('mobile.profile.notSet', 'Not set')} onPress={() => router.push('/name-edit')} /> : null}
        <ListRow label={t('mobile.profile.username', 'PTCGL username')} value={name || t('mobile.profile.notSet', 'Not set')} />
        <ListRow label="trainingcourt.app" onPress={() => open(env.webUrl)} last />
      </Card>

      <SectionHeader title={t('sidebar.about', 'About')} />
      <Card padded={false}>
        <ListRow label={t('mobile.profile.privacy', 'Privacy Policy')} onPress={() => open(web('/privacy'))} />
        <ListRow label={t('mobile.profile.support', 'Support')} onPress={() => open(web('/support'))} last />
      </Card>

      <Card padded={false} style={styles.signOut}>
        <ListRow label={isDemo ? t('mobile.profile.exitDemo', 'Exit demo') : t('auth.logOut', 'Sign out')} destructive onPress={() => void signOut()} last={isDemo} />
        {isDemo ? null : <ListRow label={deleting ? t('mobile.profile.deleting', 'Deleting account…') : t('mobile.profile.deleteAccount', 'Delete account')} destructive onPress={deleting ? undefined : deleteAccount} last />}
      </Card>

      <Text variant="caption" tone="tertiary" align="center" style={styles.version}>
        {versionLabel()}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.lg },
  avatar: { width: size.avatar.lg, height: size.avatar.lg, borderRadius: size.avatar.lg / 2, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm, overflow: 'hidden' },
  signOut: { marginTop: space.xxl },
  version: { marginTop: space.lg },
});
