import { StyleSheet, View, type ViewProps } from 'react-native';

import { hairline, layout, radius, useTheme } from './theme';

export type CardProps = ViewProps & { padded?: boolean; muted?: boolean };

/** Raised, continuous-corner surface. All grouped content sits on cards. */
export function Card({ style, padded = true, muted, ...rest }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        { backgroundColor: muted ? colors.surfaceMuted : colors.surface, borderColor: colors.border },
        padded && styles.padded,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: hairline, overflow: 'hidden' },
  padded: { padding: layout.cardPadding },
});
