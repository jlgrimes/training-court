import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptics } from './haptics';
import { Icon } from './icon';
import { Text } from './text';
import { hairline, opacity, size, space, useTheme } from './theme';

/**
 * Settings-style row for grouped lists: optional leading accessory, a label, a trailing value,
 * and a chevron when it navigates. Put several inside a <Card padded={false}>.
 */
export function ListRow({ leading, label, detail, value, trailing, onPress, action, destructive, last }: { leading?: ReactNode; label: string; detail?: string; value?: string; /** A control on the right, like a switch. */ trailing?: ReactNode; onPress?: () => void; /** Does something in place instead of navigating: accent label, no chevron. */ action?: boolean; destructive?: boolean; last?: boolean }) {
  const { colors } = useTheme();
  const body = (
    <View style={[styles.row, !last && { borderBottomColor: colors.border, borderBottomWidth: hairline }]}>
      {leading}
      <View style={styles.text}>
        <Text variant="body" tone={destructive ? 'loss' : action ? 'accent' : 'primary'} numberOfLines={1}>
          {label}
        </Text>
        {detail ? (
          <Text variant="footnote" tone="secondary" numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="body" tone="secondary" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {onPress && !destructive && !action ? <Icon name="chevron-right" size={size.icon.xs} color={colors.textTertiary} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : 1 })}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.control.md, paddingVertical: space.md, marginHorizontal: space.lg },
  text: { flex: 1, gap: space.xxs },
});
