import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Game, TournamentWithRecord } from '@/data/types';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, size, space, Text } from '@/ui';
import { placementLabel } from './labels';

/** Name, dates, deck (as sprites) and the record. Placement only when there is one. */
export function TournamentCard({ tournament }: { tournament: TournamentWithRecord; game: Game }) {
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${tournament.name}, ${archetypeLabel(tournament.deck, 'no deck')}`}
      onPress={() => router.push({ pathname: '/tournaments/[id]', params: { id: tournament.id } })}
      style={styles.card}>
      <DeckSprites archetype={tournament.deck} size={size.sprite.md} fixed />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1}>
          {tournament.name}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {dateRangeLabel(tournament.date_from, tournament.date_to)}
        </Text>
      </View>
      <View style={styles.right}>
        <Text variant="statSmall">{tournament.roundCount ? tournament.record : '–'}</Text>
        {tournament.placement ? (
          <Text variant="caption" tone="accent" weight="semibold" numberOfLines={1}>
            {placementLabel(tournament.placement)}
          </Text>
        ) : null}
      </View>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: space.xxs },
  right: { alignItems: 'flex-end', gap: space.xxs },
});
