import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { GlassSurface } from './glass-surface';
import { haptics } from './haptics';
import { Text } from './text';
import { radius, space, useTheme } from './theme';

export type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'glass' | 'ghost' | 'destructive';
  size?: 'md' | 'lg';
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({ title, onPress, variant = 'primary', size = 'md', icon, loading, disabled, style, testID }: ButtonProps) {
  const { colors } = useTheme();
  const height = size === 'lg' ? 54 : 44;
  const fg =
    variant === 'primary' ? colors.onAccent : variant === 'destructive' ? colors.loss : variant === 'ghost' ? colors.accent : colors.text;
  const content = (
    <View style={[styles.content, { height }]}>
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Text variant="headline" style={{ color: fg }}>
        {title}
      </Text>
    </View>
  );

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {variant === 'glass' ? (
        <GlassSurface interactive style={[styles.shape, { borderRadius: height / 2 }]}>
          {content}
        </GlassSurface>
      ) : (
        <View
          style={[
            styles.shape,
            { borderRadius: height / 2 },
            variant === 'primary' && { backgroundColor: colors.accent },
            variant === 'secondary' && { backgroundColor: colors.surfaceMuted },
            variant === 'destructive' && { backgroundColor: colors.surfaceMuted },
          ]}>
          {content}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shape: { borderCurve: 'continuous', overflow: 'hidden' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl },
});

export const buttonRadius = radius.pill;
