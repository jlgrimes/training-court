import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { t } from '@/i18n';
import { Button, space, Text } from '@/ui';

/**
 * Shown under an empty Battle Logs or Tournaments list. Players who made a second account with
 * another email can sign the app into the empty one and read "No tournaments yet" as deleted
 * data (feedback #1088). Name the signed-in email and offer a one-tap way back to sign-in.
 * Nothing is looked up about other accounts: we never reveal which emails are registered.
 */
export function AccountHint() {
  const { email, isDemo, signOut } = useAuth();
  if (isDemo || !email) return null;
  return (
    <View style={styles.wrap} testID="account-hint">
      <Text variant="footnote" tone="secondary" align="center">
        {t('mobile.account.signedInAs', 'Signed in as {email}', { email })}
      </Text>
      <Text variant="footnote" tone="secondary" align="center">
        {t('mobile.account.missingData', 'Missing data you saved before? It may be under a different email.')}
      </Text>
      <Button title={t('mobile.account.useDifferentEmail', 'Sign in with a different email')} variant="ghost" onPress={() => void signOut()} testID="account-hint-sign-out" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs, alignItems: 'center', paddingHorizontal: space.xxl },
});
