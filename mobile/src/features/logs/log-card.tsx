import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, ROW_SPRITE, space, Text } from '@/ui';

export const turnOrderLabel = (t: string | null | undefined) => (t === '1' ? 'Went first' : t === '2' ? 'Went second' : null);
export const logTitle = (oppArchetype: string | null | undefined) => `vs ${archetypeLabel(oppArchetype)}`;
export const logA11yLabel = (log: LogListItem) =>
  `${archetypeLabel(log.archetype)} versus ${archetypeLabel(log.opp_archetype)}, ${log.result === 'W' ? 'win' : log.result === 'L' ? 'loss' : log.result === 'T' ? 'tie' : 'no result'}`;

/** Row content for one game, like a website battle row: opponent sprites + name, turn order and time (the list draws the result fill). */
export function LogRowBody({ log, compact }: { log: LogListItem; compact?: boolean }) {
  const meta = [turnOrderLabel(log.turn_order), timeLabel(log.created_at)].filter(Boolean).join(' · ');
  return (
    <View style={styles.row}>
      <DeckSprites archetype={log.opp_archetype} size={ROW_SPRITE} fixed={!compact} />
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
