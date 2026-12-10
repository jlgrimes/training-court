import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import { Button } from './button';
import { Icon } from './icon';
import { Text } from './text';
import { space, useTheme } from './theme';

export function EmptyState({ sf, md, title, message, action }: { sf: SFSymbol; md: AndroidSymbol; title: string; message?: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
        <Icon sf={sf} md={md} size={28} color={colors.accent} />
      </View>
      <Text variant="title2" style={styles.center}>
        {title}
      </Text>
      {message ? (
        <Text variant="subhead" tone="secondary" style={styles.center}>
          {message}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

export function LoadingState() {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.wrap}>
      <Text variant="headline">Something went wrong</Text>
      <Text variant="subhead" tone="secondary" style={styles.center}>
        {message}
      </Text>
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: 64, paddingHorizontal: space.xl },
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  center: { textAlign: 'center' },
});
