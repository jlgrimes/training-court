import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { Card, normalizeResult, space, StatTile, Text, useTheme } from '@/ui';

const pct = (w: number, n: number) => (n ? `${Math.round((w / n) * 100)}%` : '–');

export function RecordSummary({ logs }: { logs: LogListItem[] }) {
  const { colors } = useTheme();
  const results = logs.map((l) => normalizeResult(l.result));
  const w = results.filter((r) => r === 'W').length;
  const l = results.filter((r) => r === 'L').length;
  const t = results.filter((r) => r === 'T').length;
  const first = logs.filter((x) => x.turn_order === '1');
  const second = logs.filter((x) => x.turn_order === '2');
  const recent = results.slice(0, 10);

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <StatTile label="Record" value={t ? `${w}-${l}-${t}` : `${w}-${l}`} caption={`${logs.length} games`} />
        <StatTile label="Win rate" value={pct(w, logs.length)} tone="accent" caption="All formats" />
      </View>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="overline" tone="secondary">
            Going first
          </Text>
          <Text variant="statSmall">{pct(first.filter((x) => x.result === 'W').length, first.length)}</Text>
        </View>
        <View style={styles.flex}>
          <Text variant="overline" tone="secondary">
            Going second
          </Text>
          <Text variant="statSmall">{pct(second.filter((x) => x.result === 'W').length, second.length)}</Text>
        </View>
      </View>
      {recent.length ? (
        <View style={styles.dotsRow} accessibilityLabel="Last 10 games">
          <Text variant="overline" tone="secondary">
            Last {recent.length}
          </Text>
          <View style={styles.dots}>
            {recent.map((r, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: r === 'W' ? colors.win : r === 'L' ? colors.loss : colors.tie }]} />
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  row: { flexDirection: 'row', gap: space.lg },
  flex: { flex: 1, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
