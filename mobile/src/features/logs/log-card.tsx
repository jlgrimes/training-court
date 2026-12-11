import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, size, space, Text } from '@/ui';

export const turnOrderLabel = (t: string | null | undefined) => (t === '1' ? 'Went first' : t === '2' ? 'Went second' : null);

/** One game, styled like a website battle row: result-tinted fill (no badge), opponent sprites + name, turn order and time. */
export function LogCard({ log }: { log: LogListItem }) {
  const meta = [turnOrderLabel(log.turn_order), timeLabel(log.created_at)].filter(Boolean).join(' · ');
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${archetypeLabel(log.archetype)} versus ${archetypeLabel(log.opp_archetype)}, ${log.result === 'W' ? 'win' : log.result === 'L' ? 'loss' : log.result === 'T' ? 'tie' : 'no result'}`}
      onPress={() => router.push({ pathname: '/logs/[id]', params: { id: log.id } })}
      result={log.result}
      style={styles.card}>
      <DeckSprites archetype={log.opp_archetype} size={size.sprite.md} fixed />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1}>
          {archetypeLabel(log.opp_archetype)}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: space.xxs },
});
