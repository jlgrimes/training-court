import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Game, TournamentWithRecord } from '@/data/types';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, space, Text } from '@/ui';
import { placementLabel } from './labels';

export function TournamentCard({ tournament, game }: { tournament: TournamentWithRecord; game: Game }) {
  return (
    <PressableCard
      accessibilityRole="button"
      onPress={() =>
        game === 'ptcg'
          ? router.push({ pathname: '/tournaments/[id]', params: { id: tournament.id } })
          : router.push({ pathname: '/pocket/tournaments/[id]', params: { id: tournament.id } })
      }
      style={styles.card}>
      <DeckSprites archetype={tournament.deck} size={48} />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1}>
          {tournament.name}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {dateRangeLabel(tournament.date_from, tournament.date_to)} · {archetypeLabel(tournament.deck, 'No deck')}
        </Text>
      </View>
      <View style={styles.right}>
        <Text variant="statSmall">{tournament.roundCount ? tournament.record : '–'}</Text>
        {tournament.placement ? (
          <Text variant="caption" tone="accent" weight="700">
            {placementLabel(tournament.placement)}
          </Text>
        ) : null}
      </View>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: 2 },
  right: { alignItems: 'flex-end', gap: 2 },
});
