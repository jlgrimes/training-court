import { Platform, StyleSheet, View } from 'react-native';

import type { GlassSurfaceProps } from './glass-surface.types';
import { useTheme } from './theme';

/** Translucent surface used where Liquid Glass is unavailable (Android, web/desktop, iOS < 26). */
export function FallbackGlassSurface({ style, tint, variant: _variant, interactive: _interactive, ...rest }: GlassSurfaceProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.base,
        { backgroundColor: tint ?? colors.surfaceGlass, borderColor: colors.border },
        Platform.OS === 'web' && (webBlur as object),
        style,
      ]}
    />
  );
}

const webBlur = { backdropFilter: 'blur(24px) saturate(180%)', WebkitBackdropFilter: 'blur(24px) saturate(180%)' };

const styles = StyleSheet.create({
  base: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});
