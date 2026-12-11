import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { useTheme } from './theme';

export type Result = 'W' | 'L' | 'T';

export const normalizeResult = (value: string | null | undefined): Result | null =>
  value === 'W' || value === 'L' || value === 'T' ? value : null;

const LONG: Record<Result, string> = { W: 'WIN', L: 'LOSS', T: 'TIE' };

/** Fixed widths so W/L/T badges and WIN/LOSS/TIE pills line up in columns across list rows. */
export const BADGE_WIDTH = { chip: 24, sm: 26, lg: 56 } as const;
export const GAME_SLOTS = 3;
export const GAME_GAP = 3;
/** Total width of the per-game column block (3 slots + gaps), for layouts that need to reserve it. */
export const GAME_COLUMNS_WIDTH = GAME_SLOTS * BADGE_WIDTH.chip + (GAME_SLOTS - 1) * GAME_GAP;

export function ResultBadge({ result, size = 'sm' }: { result: string | null | undefined; size?: 'chip' | 'sm' | 'lg' }) {
  const { colors } = useTheme();
  const r = normalizeResult(result);
  const bg = r === 'W' ? colors.win : r === 'L' ? colors.loss : colors.tie;
  const lg = size === 'lg';
  const width = BADGE_WIDTH[size];
  return (
    <View
      accessibilityLabel={r ? LONG[r] : 'No result'}
      style={[styles.badge, { backgroundColor: bg, width, height: lg ? 28 : width }]}>
      <Text variant="footnote" rounded weight="900" tone="onAccent" numberOfLines={1} style={styles.badgeText}>
        {r ? (lg ? LONG[r] : r) : '–'}
      </Text>
    </View>
  );
}

/** Row of per-game results for a best-of-three round, e.g. W L W. */
export function GameResults({ results }: { results: string[] }) {
  return (
    <View style={styles.row}>
      {results.map((r, i) => (
        <ResultBadge key={i} result={r} />
      ))}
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
      {Array.from({ length: GAME_SLOTS }, (_, i) => (
        <View key={i} style={styles.slot}>
          {results[i] ? <ResultBadge result={results[i]} size="chip" /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: 8, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 12, lineHeight: 16 },
  row: { flexDirection: 'row', gap: 4 },
  columns: { flexDirection: 'row', gap: GAME_GAP, width: GAME_COLUMNS_WIDTH },
  slot: { width: BADGE_WIDTH.chip, height: BADGE_WIDTH.chip },
});
