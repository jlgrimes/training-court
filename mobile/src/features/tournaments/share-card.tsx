import { StyleSheet, View } from 'react-native';

import type { Round, Tournament } from '@/data/types';
import { t } from '@/i18n';
import { SectionHeader, space, Text, useTheme } from '@/ui';

import { shareTextProps, TournamentHero, TournamentRoundRow } from './tournament-parts';

/** Fixed layout width of the share image, in points. Captured at 1080 px wide (3x). */
export const SHARE_CARD_WIDTH = 360;

/** Full tournament results with a compact URL below the last row. */
export function TournamentShareCard({ tournament, rounds }: { tournament: Tournament; rounds: Round[] }) {
  const { colors } = useTheme();
  return (
    <View collapsable={false} style={[styles.card, { backgroundColor: colors.background }]}>
      <TournamentHero tournament={tournament} rounds={rounds} share />
      {rounds.length ? (
        <>
          <SectionHeader title={t('mobile.tournaments.rounds', 'Rounds')} trailing={String(rounds.length)} />
          <View>
            {rounds.map((r, i) => (
              <TournamentRoundRow key={r.id} round={r} first={i === 0} last={i === rounds.length - 1} share />
            ))}
          </View>
        </>
      ) : null}
      <Text variant="caption" tone="secondary" align="right" allowFontScaling={false} style={[shareTextProps.style, styles.footer]}>
        trainingcourt.app
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same 16 pt side margin as the inset-grouped list on the tournament screen.
  card: { width: SHARE_CARD_WIDTH, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm },
  footer: { marginTop: space.sm },
});
