import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Text } from './text';
import { radius, size, space, useTheme } from './theme';
import { t } from '@/i18n';

/** Brand icon tile: the same rounded-square motif as the app icon, used by empty states and the import sheet. */
export function IconTile({ name }: { name: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
      <Icon name={name} size={size.icon.hero} color={colors.accent} />
    </View>
  );
}

export function EmptyState({ name, title, message, action }: { name: IconName; title: string; message?: string; action?: ReactNode }) {
  return (
    <View style={styles.wrap}>
      <IconTile name={name} />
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
      <IconTile name="triangle-alert" />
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
