import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { useFlag, useName, useUserData } from '@/data/queries';
import { UpdateNowRow } from '@/features/app-update';
import { REPLAY_DEFAULTS, setReplaySettings, useReplaySettings, type ReplaySettings } from '@/features/replay/replay-settings';
import { Screen } from '@/features/screen';
import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { avatarUrl } from '@/lib/avatar';
import { env } from '@/lib/env';
import { versionLabel } from '@/lib/version-label';
import { Card, ChoicePicker, haptics, Icon, ListRow, opacity, PixelSprite, SectionHeader, size, space, Text, useTheme } from '@/ui';

const web = (path: string) => env.webUrl.replace(/\/$/, '') + path;
const open = (url: string) => void WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });

export default function ProfileScreen() {
  const { email, isDemo, signOut, source, userId } = useAuth();
  const user = useUserData();
  // Only TC Wrapped uses the name, so only ask players who have it.
  const asksName = useFlag('tc-wrapped').on;
  const ownName = useName(asksName);
  const { colors } = useTheme();
  const [deleting, setDeleting] = useState(false);
  const name = user.data?.live_screen_name;
  const avatar = user.data?.avatar;
  const initial = (name || email || '?').slice(0, 1).toUpperCase();

  const replay = useReplaySettings() ?? REPLAY_DEFAULTS;
  const changeReplay = (change: Partial<ReplaySettings>) => {
    void setReplaySettings(change);
    track([isDemo ? 'demo' : 'live', userId], 'replay_settings_changed');
  };
  const autoPlayLabel = t('mobile.profile.replayAutoPlay', 'Auto play on open');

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('preferences.avatar.select', 'Select an avatar')}
          onPress={() => {
            haptics.tap();
            router.push('/avatar-picker');
          }}
          style={({ pressed }) => [styles.avatarButton, { opacity: pressed ? opacity.pressed : 1 }]}>
          {avatar ? (
            <View style={[styles.avatar, { backgroundColor: colors.surfaceMuted }]}>
              <PixelSprite uri={avatarUrl(avatar)} size={size.avatar.lg} />
            </View>
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
              <Text variant="title1" tone="onAccent" weight="black">
                {initial}
              </Text>
            </View>
          )}
          <View style={[styles.edit, { backgroundColor: colors.surfaceMuted, borderColor: colors.background }]}>
            <Icon name="pencil" size={size.icon.xs} color={colors.text} />
          </View>
        </Pressable>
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

      <SectionHeader title={t('mobile.profile.replay', 'Battle log replay')} />
      <Card padded={false}>
        <ListRow
          label={autoPlayLabel}
          trailing={
            <Switch
              accessibilityLabel={autoPlayLabel}
              value={replay.autoPlay}
              onValueChange={(autoPlay) => {
                haptics.tap();
                changeReplay({ autoPlay });
              }}
              trackColor={{ true: colors.accent }}
              // Android tints the thumb teal by default.
              thumbColor={Platform.OS === 'android' ? colors.onAccent : undefined}
              style={styles.switch}
            />
          }
        />
        <View style={styles.picker}>
          <ChoicePicker
            label={t('mobile.profile.replaySpeed', 'Default speed')}
            value={String(replay.speed)}
            onChange={(v) => changeReplay({ speed: v === '2' ? 2 : 1 })}
            options={[{ value: '1', label: '1x' }, { value: '2', label: '2x' }]}
          />
        </View>
      </Card>

      <SectionHeader title={t('sidebar.about', 'About')} />
      <Card padded={false}>
        <UpdateNowRow />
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
  avatarButton: { marginBottom: space.sm },
  avatar: { width: size.avatar.lg, height: size.avatar.lg, borderRadius: size.avatar.lg / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  edit: { position: 'absolute', right: -space.xs, bottom: -space.xs, width: size.badge.sm, height: size.badge.sm, borderRadius: size.badge.sm / 2, borderWidth: size.borderSelected, alignItems: 'center', justifyContent: 'center' },
  // The switch is taller than a line of text; keep its row as tall as the others.
  switch: { marginVertical: -space.xs },
  picker: { paddingHorizontal: space.lg, paddingVertical: Platform.OS === 'ios' ? 0 : space.md },
  signOut: { marginTop: space.xxl },
  version: { marginTop: space.lg },
});
