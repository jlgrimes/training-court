import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useDeleteTournament, usePrefetch } from '@/data/queries';
import type { Game, TournamentWithRecord } from '@/data/types';
import { SwipeRow } from '@/features/row-actions';
import { useSplitSelection } from '@/features/split';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, DeckSprites, PressableCard, size, space, Text, useTheme } from '@/ui';
import { placementLabel } from './labels';

/** Name, dates, deck (as sprites) and the record. Placement only when there is one. Swipe for Edit / Delete. */
export function TournamentCard({ tournament, game }: { tournament: TournamentWithRecord; game: Game }) {
  const { colors } = useTheme();
  const prefetch = usePrefetch();
  const del = useDeleteTournament(game);
  const split = useSplitSelection();
  const selected = split?.selectedId === tournament.id;
  return (
    <SwipeRow
      onEdit={() => router.push({ pathname: '/tournament-edit', params: { game, id: tournament.id } })}
      onDelete={() => del.mutate(tournament.id)}
      deleteTitle={`Delete ${tournament.name}?`}
      deleteMessage="The tournament and all of its rounds will be deleted. This can't be undone.">
      <PressableCard
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${tournament.name}, ${archetypeLabel(tournament.deck, 'no deck')}`}
        onPressIn={() => void prefetch.tournament(tournament.id, game)}
        onPress={() => (split ? split.select(tournament.id) : router.push({ pathname: '/tournaments/[id]', params: { id: tournament.id, title: tournament.name } }))}
        style={[styles.card, selected && { borderColor: colors.accent, borderWidth: 2 }]}>
        <DeckSprites archetype={tournament.deck} size={size.sprite.md} fixed={!split} />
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
    </SwipeRow>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: space.xxs },
  right: { alignItems: 'flex-end', gap: space.xxs },
});
