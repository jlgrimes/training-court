import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { useUserData } from '@/data/queries';
import { Screen } from '@/features/screen';
import { env } from '@/lib/env';
import { Button, Card, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

export default function ProfileScreen() {
  const { email, isDemo, signOut } = useAuth();
  const user = useUserData();
  const { colors } = useTheme();
  const initial = (user.data?.live_screen_name || email || '?').slice(0, 1).toUpperCase();

  return (
    <Screen>
      <Card style={styles.hero}>
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <Text variant="title" tone="onAccent" rounded weight="900">
            {initial}
          </Text>
        </View>
        <Text variant="title2">{user.data?.live_screen_name || 'Trainer'}</Text>
        <Text variant="subhead" tone="secondary">
          {email}
        </Text>
        {isDemo ? (
          <Text variant="footnote" tone="accent" weight="700">
            DEMO MODE · sample data
          </Text>
        ) : null}
      </Card>
      <Card style={styles.list}>
        <Text variant="overline" tone="secondary">
          PTCGL username
        </Text>
        <Text variant="body">{user.data?.live_screen_name || 'Set when you import your first log'}</Text>
      </Card>
      <View style={styles.actions}>
        <Button title="Open trainingcourt.app" variant="secondary" onPress={() => void WebBrowser.openBrowserAsync(env.webUrl)} />
        <Button title={isDemo ? 'Exit demo' : t('auth.logOut', 'Sign out')} variant="destructive" onPress={() => void signOut()} />
      </View>
      <Text variant="caption" tone="tertiary" style={styles.version}>
        Training Court {Constants.expoConfig?.version ?? ''}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  list: { gap: space.xs },
  actions: { gap: space.sm, marginTop: space.md },
  version: { textAlign: 'center', marginTop: space.lg },
});
