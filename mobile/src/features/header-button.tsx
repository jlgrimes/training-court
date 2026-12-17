import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { Pressable } from 'react-native';

import { haptics, hitSlop, Icon, opacity, size, space, useTheme } from '@/ui';

/** Toolbar icon button. On iOS 26 the system wraps header items in Liquid Glass. */
export function HeaderButton({ sf, md, label, onPress }: { sf: SFSymbol; md: AndroidSymbol; label: string; onPress: () => void }) {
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
      style={({ pressed }) => ({ opacity: pressed ? opacity.muted : 1, paddingHorizontal: space.xs })}>
      <Icon sf={sf} md={md} size={size.icon.md} color={colors.accent} />
    </Pressable>
  );
}
