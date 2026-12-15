import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import { Button } from './button';
import { Icon } from './icon';
import { Text } from './text';
import { radius, size, space, useTheme } from './theme';
import { t } from '@/i18n';

/** Brand icon tile: the same rounded-square motif as the app icon, used by empty states and the import sheet. */
export function IconTile({ sf, md }: { sf: SFSymbol; md: AndroidSymbol }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
      <Icon sf={sf} md={md} size={size.icon.hero} color={colors.accent} />
    </View>
  );
}

export function EmptyState({ sf, md, title, message, action }: { sf: SFSymbol; md: AndroidSymbol; title: string; message?: string; action?: ReactNode }) {
  return (
    <View style={styles.wrap}>
      <IconTile sf={sf} md={md} />
      <View style={styles.copy}>
        <Text variant="title3" align="center">
          {title}
        </Text>
        {message ? (
          <Text variant="subhead" tone="secondary" align="center">
            {message}
          </Text>
        ) : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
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
      <IconTile sf="exclamationmark.triangle" md="warning" />
      <View style={styles.copy}>
        <Text variant="title3" align="center">
          {t('mobile.error.title', 'Something went wrong')}
        </Text>
        <Text variant="subhead" tone="secondary" align="center">
          {message}
        </Text>
      </View>
      {onRetry ? <Button title={t('mobile.error.retry', 'Try again')} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingVertical: space.huge, paddingHorizontal: space.xxl },
  copy: { gap: space.xs, alignItems: 'center' },
  action: { alignSelf: 'stretch' },
  tile: { width: size.iconTile, height: size.iconTile, borderRadius: radius.lg, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
