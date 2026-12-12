import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { GlassSurface } from './glass-surface';
import { haptics } from './haptics';
import { Text } from './text';
import { opacity, pressScale, radius, size, space, useTheme } from './theme';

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

export function Button({ title, onPress, variant = 'primary', size: s = 'md', icon, loading, disabled, style, testID }: ButtonProps) {
  const { colors } = useTheme();
  const height = size.control[s];
  const fg = variant === 'primary' ? colors.onButtonPrimary : variant === 'destructive' ? colors.loss : variant === 'ghost' ? colors.accent : colors.text;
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
      style={({ pressed }) => [{ opacity: disabled ? opacity.disabled : pressed ? opacity.pressed : 1, transform: [{ scale: pressed ? pressScale.button : 1 }] }, style]}>
      {variant === 'glass' ? (
        <GlassSurface interactive style={[styles.shape, { borderRadius: radius.pill }]}>
          {content}
        </GlassSurface>
      ) : (
        <View
          style={[
            styles.shape,
            variant === 'primary' && { backgroundColor: colors.buttonPrimary },
            (variant === 'secondary' || variant === 'destructive') && { backgroundColor: colors.surfaceMuted },
          ]}>
          {content}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shape: { borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xxl },
});
