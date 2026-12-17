import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, ROW_SPRITE, space, Text } from '@/ui';
import { t } from '@/i18n';

export const turnOrderLabel = (o: string | null | undefined) => (o === '1' ? t('mobile.logs.wentFirst', 'Went first') : o === '2' ? t('mobile.logs.wentSecond', 'Went second') : null);
export const logTitle = (oppArchetype: string | null | undefined) => t('mobile.logs.vs', 'vs {deck}', { deck: archetypeLabel(oppArchetype) });
export const resultWord = (r: string | null | undefined) =>
  r === 'W' ? t('mobile.result.win', 'win') : r === 'L' ? t('mobile.result.loss', 'loss') : r === 'T' ? t('mobile.result.tie', 'tie') : t('mobile.result.none', 'no result');
export const logA11yLabel = (log: LogListItem) =>
  t('mobile.logs.a11y', '{mine} versus {theirs}, {result}', { mine: archetypeLabel(log.archetype), theirs: archetypeLabel(log.opp_archetype), result: resultWord(log.result) });

/** Row content for one game, like a website battle row: opponent sprites + name, turn order and time (the list draws the result fill). */
export function LogRowBody({ log, compact }: { log: LogListItem; compact?: boolean }) {
  const meta = [turnOrderLabel(log.turn_order), timeLabel(log.created_at)].filter(Boolean).join(' · ');
  return (
    <View style={styles.row}>
      <DeckSprites archetype={log.opp_archetype} size={ROW_SPRITE} overlap={0.5} fixed />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1}>
          {archetypeLabel(log.opp_archetype)}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: space.xxs },
});
