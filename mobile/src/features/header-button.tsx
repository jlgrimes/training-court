import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { Pressable } from 'react-native';

import { haptics, Icon, useTheme } from '@/ui';

/** Toolbar icon button. On iOS 26 the system wraps header items in Liquid Glass. */
export function HeaderButton({ sf, md, label, onPress }: { sf: SFSymbol; md: AndroidSymbol; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, paddingHorizontal: 6 })}>
      <Icon sf={sf} md={md} size={22} color={colors.accent} />
    </Pressable>
  );
}
