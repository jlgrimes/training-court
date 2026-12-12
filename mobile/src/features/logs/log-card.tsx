import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, ROW_SPRITE, space, Text } from '@/ui';

export const turnOrderLabel = (t: string | null | undefined) => (t === '1' ? 'Went first' : t === '2' ? 'Went second' : null);
export const logTitle = (oppArchetype: string | null | undefined) => 'vs ' + archetypeLabel(oppArchetype);
export const logA11yLabel = (log: LogListItem) =>
  archetypeLabel(log.archetype) + ' versus ' + archetypeLabel(log.opp_archetype) + ', ' + (log.result === 'W' ? 'win' : log.result === 'L' ? 'loss' : log.result === 'T' ? 'tie' : 'no result');

/** Row content for one game, like the website: opponent sprites only on the left, turn order and time on the right (the list draws the result fill). */
export function LogRowBody({ log }: { log: LogListItem; compact?: boolean }) {
  return (
    <View style={styles.row}>
      <DeckSprites archetype={log.opp_archetype} size={ROW_SPRITE} />
      <View style={styles.meta}>
        {turnOrderLabel(log.turn_order) ? (
          <Text variant="subhead" weight="semibold" numberOfLines={1}>
            {turnOrderLabel(log.turn_order)}
          </Text>
        ) : null}
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {timeLabel(log.created_at)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  meta: { alignItems: 'flex-end', gap: space.xxs },
});
