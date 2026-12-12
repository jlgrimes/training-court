import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useDeleteLog, usePrefetch } from '@/data/queries';
import type { LogListItem } from '@/data/types';
import { openLogDecks } from '@/features/logs/log-detail';
import { SwipeRow } from '@/features/row-actions';
import { useSplitSelection } from '@/features/split';
import { timeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, size, space, Text, useTheme } from '@/ui';

export const turnOrderLabel = (t: string | null | undefined) => (t === '1' ? 'Went first' : t === '2' ? 'Went second' : null);
export const logTitle = (oppArchetype: string | null | undefined) => `vs ${archetypeLabel(oppArchetype)}`;

/** One game, styled like a website battle row: result-tinted fill (no badge), opponent sprites + name, turn order and time. Swipe for Edit decks / Delete. */
export function LogCard({ log }: { log: LogListItem }) {
  const { colors } = useTheme();
  const meta = [turnOrderLabel(log.turn_order), timeLabel(log.created_at)].filter(Boolean).join(' · ');
  const prefetch = usePrefetch();
  const del = useDeleteLog();
  const split = useSplitSelection();
  const selected = split?.selectedId === log.id;
  return (
    <SwipeRow onEdit={() => openLogDecks(log.id)} onDelete={() => del.mutate(log.id)} deleteTitle="Delete this battle log?" deleteMessage={`${logTitle(log.opp_archetype)} will be removed from Training Court on every device.`}>
      <PressableCard
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${archetypeLabel(log.archetype)} versus ${archetypeLabel(log.opp_archetype)}, ${log.result === 'W' ? 'win' : log.result === 'L' ? 'loss' : log.result === 'T' ? 'tie' : 'no result'}`}
        onPressIn={() => void prefetch.log(log.id)}
        onPress={() => (split ? split.select(log.id) : router.push({ pathname: '/logs/[id]', params: { id: log.id, title: logTitle(log.opp_archetype) } }))}
        result={log.result}
        style={[styles.card, selected && { borderColor: colors.accent, borderWidth: 2 }]}>
        <DeckSprites archetype={log.opp_archetype} size={size.sprite.md} fixed={!split} />
        <View style={styles.text}>
          <Text variant="headline" numberOfLines={1}>
            {archetypeLabel(log.opp_archetype)}
          </Text>
          <Text variant="footnote" tone="secondary" numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </PressableCard>
    </SwipeRow>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: space.xxs },
});
