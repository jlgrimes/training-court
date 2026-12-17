import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { Round, Tournament } from '@/data/types';
import { t } from '@/i18n';
import { SectionHeader, space, Text, useTheme } from '@/ui';

import { shareTextProps, TournamentHero, TournamentRoundRow } from './tournament-parts';

/** Fixed layout width of the share image, in points. Captured at 1080 px wide (3x). */
export const SHARE_CARD_WIDTH = 360;

const LOGO = require('../../../assets/brand/logo.png');
const LOGO_ASPECT = 3156 / 660;
const LOGO_WIDTH = 104;

/**
 * The share image: a thin wrapper that stacks the tournament screen's own shared pieces (hero, rounds
 * section header, round rows) at a fixed width, plus the logo and trainingcourt.app footer. Follows the
 * phone's theme; in dark mode the logo is inverted exactly as Wordmark does it.
 */
export function TournamentShareCard({ tournament, rounds }: { tournament: Tournament; rounds: Round[] }) {
  const { colors, dark } = useTheme();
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
      <View style={styles.footer}>
        <Image source={LOGO} contentFit="contain" tintColor={dark ? '#FFFFFF' : undefined} style={{ width: LOGO_WIDTH, height: LOGO_WIDTH / LOGO_ASPECT }} />
        <Text variant="footnote" tone="secondary" weight="medium" allowFontScaling={false} style={shareTextProps.style}>
          trainingcourt.app
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same 16 pt side margin as the inset-grouped list on the tournament screen.
  card: { width: SHARE_CARD_WIDTH, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xl },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl },
});
