import { StyleSheet, View } from 'react-native';

import type { TournamentWithRecord } from '@/data/types';
import { dateRangeLabel } from '@/lib/dates';
import { DeckSprites, ROW_SPRITE, space, Text } from '@/ui';
import { placementLabel } from './labels';

/** Row content: deck sprites, name, dates, then the record and placement. */
export function TournamentRowBody({ tournament, compact }: { tournament: TournamentWithRecord; compact?: boolean }) {
  return (
    <View style={styles.row}>
      <DeckSprites archetype={tournament.deck} size={ROW_SPRITE} fixed={!compact} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: space.xxs },
  right: { alignItems: 'flex-end', gap: space.xxs },
});
