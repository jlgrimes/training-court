import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { useUserData } from '@/data/queries';
import { Screen } from '@/features/screen';
import { t } from '@/i18n';
import { env } from '@/lib/env';
import { Card, ListRow, SectionHeader, size, space, Text, useTheme } from '@/ui';

export default function ProfileScreen() {
  const { email, isDemo, signOut } = useAuth();
  const user = useUserData();
  const { colors } = useTheme();
  const name = user.data?.live_screen_name;
  const initial = (name || email || '?').slice(0, 1).toUpperCase();

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <Text variant="title1" tone="onAccent" rounded weight="black">
            {initial}
          </Text>
        </View>
        <Text variant="title2" align="center">
          {name || 'Trainer'}
        </Text>
        <Text variant="subhead" tone="secondary" align="center">
          {isDemo ? 'Demo mode · sample data' : email}
        </Text>
      </View>

      <SectionHeader title="Account" />
      <Card padded={false}>
        <ListRow label="PTCGL username" value={name || 'Not set'} />
        <ListRow label="trainingcourt.app" onPress={() => void WebBrowser.openBrowserAsync(env.webUrl)} last />
      </Card>

      <Card padded={false} style={styles.signOut}>
        <ListRow label={isDemo ? 'Exit demo' : t('auth.logOut', 'Sign out')} destructive onPress={() => void signOut()} last />
      </Card>

      <Text variant="caption" tone="tertiary" align="center" style={styles.version}>
        Training Court {Constants.expoConfig?.version ?? ''} ({Constants.expoConfig?.ios?.buildNumber ?? ''})
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.lg },
  avatar: { width: size.avatar.lg, height: size.avatar.lg, borderRadius: size.avatar.lg / 2, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  signOut: { marginTop: space.xxl },
  version: { marginTop: space.lg },
});
