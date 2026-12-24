import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { gameColumns, gameColumnsWidth, radius, size, useTheme, type Palette } from './theme';
import { t } from '@/i18n';

export type Result = 'W' | 'L' | 'T';

export const normalizeResult = (value: string | null | undefined): Result | null =>
  value === 'W' || value === 'L' || value === 'T' ? value : null;

const LONG: Record<Result, () => string> = { W: () => t('mobile.result.WIN', 'WIN'), L: () => t('mobile.result.LOSS', 'LOSS'), T: () => t('mobile.result.TIE', 'TIE') };

/** Fill and text color of a round row with this result (mint / rose / yellow). */
export const resultTint = (r: Result, c: Palette) =>
  r === 'W' ? { fill: c.rowWin, text: c.rowWinTextStrong } : r === 'L' ? { fill: c.rowLoss, text: c.rowLossTextStrong } : { fill: c.rowTie, text: c.rowTieTextStrong };

/**
 * Result marker. 'chip' / 'sm' are square W/L/T tiles; 'lg' is a fixed-width WIN/LOSS/TIE pill.
 * Every size has a fixed width so results line up in columns across list rows.
 */
export function ResultBadge({ result, size: s = 'sm', soft }: { result: string | null | undefined; size?: 'chip' | 'sm' | 'lg'; /** Tinted like the round rows instead of a solid fill. */ soft?: boolean }) {
  const { colors } = useTheme();
  const r = normalizeResult(result);
  const tint = soft && r ? resultTint(r, colors) : null;
  const bg = tint?.fill ?? (r === 'W' ? colors.win : r === 'L' ? colors.loss : colors.tie);
  const lg = s === 'lg';
  const box = lg ? { width: size.badge.pillWidth, height: size.badge.pillHeight, borderRadius: radius.pill } : { width: size.badge[s], height: size.badge[s], borderRadius: radius.xs };
  return (
    <View accessibilityLabel={r ? LONG[r]() : t('mobile.result.noResult', 'No result')} style={[styles.badge, box, { backgroundColor: bg }]}>
      <Text variant="badge" tone="onAccent" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={tint && { color: tint.text }}>
        {r ? (lg ? LONG[r]() : r) : '–'}
      </Text>
    </View>
  );
}

/**
 * Per-game results in fixed-width slots (game 1 / 2 / 3), so the same game lines up vertically in
 * every row of a list no matter how wide the rest of the row is. Unplayed games stay empty.
 */
export function GameColumns({ results }: { results: string[] }) {
  return (
    <View style={styles.columns}>
      {Array.from({ length: gameColumns.slots }, (_, i) => (
        <View key={i} style={styles.slot}>
          {results[i] ? <ResultBadge result={results[i]} size="chip" /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  columns: { flexDirection: 'row', gap: gameColumns.gap, width: gameColumnsWidth },
  slot: { width: size.badge.chip, height: size.badge.chip },
});
