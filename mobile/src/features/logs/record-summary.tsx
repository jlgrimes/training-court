import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { Card, hairline, normalizeResult, size, space, StatTile, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

const pct = (w: number, n: number) => (n ? `${Math.round((w / n) * 100)}%` : '–');

/** Headline numbers only: record, win rate, first/second split, and recent form. */
export function RecordSummary({ logs }: { logs: LogListItem[] }) {
  const { colors } = useTheme();
  const results = logs.map((l) => normalizeResult(l.result));
  const w = results.filter((r) => r === 'W').length;
  const l = results.filter((r) => r === 'L').length;
  const ties = results.filter((r) => r === 'T').length;
  const first = logs.filter((x) => x.turn_order === '1');
  const second = logs.filter((x) => x.turn_order === '2');
  const recent = results.slice(0, 10);

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <StatTile label={t('mobile.stats.record', 'Record')} value={ties ? `${w}-${l}-${ties}` : `${w}-${l}`} />
        <StatTile label={t('mobile.stats.winRate', 'Win rate')} value={pct(w, logs.length)} tone="accent" />
      </View>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.row}>
        <StatTile small label={t('mobile.stats.goingFirst', 'Going first')} value={pct(first.filter((x) => x.result === 'W').length, first.length)} />
        <StatTile small label={t('mobile.stats.goingSecond', 'Going second')} value={pct(second.filter((x) => x.result === 'W').length, second.length)} />
      </View>
      {recent.length ? (
        <View style={styles.formRow} accessibilityLabel={t('mobile.stats.lastGames', 'Last {count} games', { count: recent.length })}>
          <Text variant="overline" tone="secondary">
            {t('mobile.stats.lastN', 'Last {count}', { count: recent.length })}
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
  divider: { height: hairline },
  formRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: space.xs },
  dot: { width: size.formDot, height: size.formDot, borderRadius: size.formDot / 2 },
});
