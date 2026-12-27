import { StyleSheet, View, type ViewProps } from 'react-native';

import { normalizeResult } from './result-badge';
import { hairline, layout, radius, useTheme } from './theme';

export type CardProps = ViewProps & { padded?: boolean; muted?: boolean; /** Tints the card like a website result row (emerald / red / yellow fill, no border). */ result?: string | null };

/** Raised, continuous-corner surface. All grouped content sits on cards. */
export function Card({ style, padded = true, muted, result, ...rest }: CardProps) {
  const r = normalizeResult(result);
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        { backgroundColor: muted ? colors.surfaceMuted : colors.surface, borderColor: colors.border },
        r && { backgroundColor: r === 'W' ? colors.rowWin : r === 'L' ? colors.rowLoss : colors.rowTie, borderColor: 'transparent' },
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
