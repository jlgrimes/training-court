import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, ResultBadge, size, space, Text } from '@/ui';

export const turnOrderLabel = (t: string | null | undefined) => (t === '1' ? 'Went first' : t === '2' ? 'Went second' : null);

/** One game: who you played (sprites + name), when, and the result. Your own deck lives on the detail screen. */
export function LogCard({ log }: { log: LogListItem }) {
  const meta = [turnOrderLabel(log.turn_order), timeLabel(log.created_at)].filter(Boolean).join(' · ');
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${archetypeLabel(log.archetype)} versus ${archetypeLabel(log.opp_archetype)}`}
      onPress={() => router.push({ pathname: '/logs/[id]', params: { id: log.id } })}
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
      <ResultBadge result={log.result} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: space.xxs },
});
