import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const ins = useSafeAreaInsets();
  // iPhone Duo's cover screen (folded) puts the status and tab rail on the right edge, reported as a
  // right safe-area inset; subtract the side insets (same as the detail header) or the row runs under
  // the rail and the record and placement get clipped. In the split view the sidebar is the left pane:
  // it touches the left edge only, and its right edge is the divider, not the rail.
  const sideInsets = compact ? ins.left : ins.left + ins.right;
  const width = container - sideInsets - 2 * LIST_MARGIN - 2 * layout.cardPadding;
  return (
    <View style={[styles.row, { width }]}>
      <DeckSprites archetype={tournament.deck} size={ROW_SPRITE} overlap={0.5} fixed />
      <View style={styles.text}>
        {/* The name wraps onto as many lines as it needs (website CardTitle); the record and placement stay on the right. */}
        <Text variant="headline">{tournament.name}</Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {dateRangeLabel(tournament.date_from, tournament.date_to)}
        </Text>
      </View>
      <View style={styles.right}>
        <Text variant="statSmall" numberOfLines={1}>
          {tournament.roundCount ? tournament.record : '–'}
        </Text>
        {tournament.placement ? (
          <Text variant="caption" tone="secondary" numberOfLines={1}>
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
