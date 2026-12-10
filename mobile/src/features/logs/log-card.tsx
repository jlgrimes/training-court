import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { LogListItem } from '@/data/types';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, ResultBadge, space, Text } from '@/ui';

export const turnOrderLabel = (t: string | null | undefined) => (t === '1' ? 'Went first' : t === '2' ? 'Went second' : null);

export function LogCard({ log }: { log: LogListItem }) {
  const meta = [turnOrderLabel(log.turn_order), log.format, timeLabel(log.created_at)].filter(Boolean).join(' · ');
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${archetypeLabel(log.archetype)} versus ${archetypeLabel(log.opp_archetype)}`}
      onPress={() => router.push({ pathname: '/logs/[id]', params: { id: log.id } })}
      style={styles.card}>
      <View style={styles.sprites}>
        <DeckSprites archetype={log.archetype} size={38} />
        <Text variant="caption" tone="tertiary" weight="700">
          VS
        </Text>
        <DeckSprites archetype={log.opp_archetype} size={38} />
      </View>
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
  sprites: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { flex: 1, gap: 2 },
});
