import { Platform, Pressable } from 'react-native';

import { haptics, hitSlop, Icon, type IconName, opacity, size, space, useTheme } from '@/ui';

/** Toolbar icon button. On iOS 26 the system wraps header items in Liquid Glass. */
export function HeaderButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlop.md}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [
        { opacity: pressed ? opacity.muted : 1, paddingHorizontal: space.xs },
        // Android: the same box as the three-dot MoreMenuButton in the detail headers (32 pt tall, 4 pt side padding), so the + sits in the same spot.
        Platform.OS === 'android' ? styles.androidBox : null,
      ]}>
      <Icon name={name} size={size.icon.md} color={colors.accent} />
    </Pressable>
  );
}

const styles = {
  androidBox: { width: size.control.sm + space.xs * 2, height: size.control.sm, alignItems: 'center', justifyContent: 'center' },
} as const;
