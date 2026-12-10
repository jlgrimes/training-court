import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { useTheme } from './theme';

export type Result = 'W' | 'L' | 'T';

export const normalizeResult = (value: string | null | undefined): Result | null =>
  value === 'W' || value === 'L' || value === 'T' ? value : null;

const LONG: Record<Result, string> = { W: 'WIN', L: 'LOSS', T: 'TIE' };

export function ResultBadge({ result, size = 'sm' }: { result: string | null | undefined; size?: 'sm' | 'lg' }) {
  const { colors } = useTheme();
  const r = normalizeResult(result);
  const bg = r === 'W' ? colors.win : r === 'L' ? colors.loss : colors.tie;
  const lg = size === 'lg';
  return (
    <View
      accessibilityLabel={r ? LONG[r] : 'No result'}
      style={[styles.badge, { backgroundColor: bg, minWidth: lg ? 64 : 26, height: lg ? 30 : 26, paddingHorizontal: lg ? 12 : 6 }]}>
      <Text variant={lg ? 'headline' : 'footnote'} rounded weight="900" tone="onAccent">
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

const styles = StyleSheet.create({
  badge: { borderRadius: 8, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 4 },
});
