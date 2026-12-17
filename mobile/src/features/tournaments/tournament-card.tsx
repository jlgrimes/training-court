import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { TournamentWithRecord } from '@/data/types';
import { dateRangeLabel } from '@/lib/dates';
import { DeckSprites, layout, ROW_SPRITE, space, Text } from '@/ui';
import { placementLabel } from './labels';

/** Inset-grouped list side margin on iOS (pt). */
const LIST_MARGIN = 16;

/** Row content: deck sprites, name, dates, then the record and placement. */
export function TournamentRowBody({ tournament, compact }: { tournament: TournamentWithRecord; compact?: boolean }) {
  const { width: windowWidth } = useWindowDimensions();
  // The SwiftUI list row lays this hosted content out wider than the visible card, so size the row to
  // the card's real content width: window (or the 42% split sidebar) minus list margins and card padding.
  const container = compact ? Math.round(windowWidth * 0.42) : windowWidth;
  const width = container - 2 * LIST_MARGIN - 2 * layout.cardPadding;
  return (
    <View style={[styles.row, { width }]}>
      <DeckSprites archetype={tournament.deck} size={ROW_SPRITE} overlap={0.5} />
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
  text: { flex: 1, minWidth: 0, gap: space.xxs },
  right: { alignItems: 'flex-end', flexShrink: 0, gap: space.xxs },
});
