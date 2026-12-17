import { convertGameResultsToRoundResult, getRecordObj } from '@training-court/core';
import { StyleSheet, View } from 'react-native';

import type { Round, Tournament } from '@/data/types';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeParts, DeckSprites, normalizeResult, radius, ROW_SPRITE, size, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

import { categoryLabel, matchEndLabel, placementLabel } from './labels';

/**
 * The tournament screen's visual pieces, shared by the real detail screen (iOS and Android) and the share
 * image, so the image always shows exactly what the screen shows. Plain cross-platform RN views.
 */

/**
 * Text in the share image must lay out like iOS on Android too: no Android font padding, no font scaling.
 * On the screen the same components keep the app's normal text behaviour.
 */
export const shareTextProps = { allowFontScaling: false, style: { includeFontPadding: false } } as const;

function Chip({ label, share }: { label: string; share?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: colors.accentSoft }]}>
      <Text variant="footnote" tone="accent" weight="semibold" {...(share ? { allowFontScaling: false, style: shareTextProps.style } : null)}>
        {label}
      </Text>
    </View>
  );
}

/** Compact header arranged like the website's tournament page: name, date and chips on the left, the record with the deck sprite under it on the right. */
export function TournamentHero({ tournament, rounds, width, share }: { tournament: Tournament; rounds: Round[]; width?: number; share?: boolean }) {
  const rec = getRecordObj(rounds);
  const chips = [categoryLabel(tournament.category), placementLabel(tournament.placement), tournament.format].filter(Boolean) as string[];
  const tp = share ? { allowFontScaling: false } : {};
  const fp = share ? shareTextProps.style : null;
  return (
    <View style={[styles.heroWrap, width !== undefined ? { width } : null]}>
      <View style={styles.hero}>
        <View style={styles.heroLeft}>
          <Text variant="title2" {...tp} style={fp}>
            {tournament.name}
          </Text>
          <Text variant="footnote" tone="secondary" {...tp} style={fp}>
            {dateRangeLabel(tournament.date_from, tournament.date_to)}
          </Text>
          {chips.length ? (
            <View style={styles.chips}>
              {chips.map((c) => (
                <Chip key={c} label={c} share={share} />
              ))}
            </View>
          ) : null}
        </View>
        <View style={styles.heroRight}>
          <Text variant="title2" {...tp} style={[styles.heroRecord, fp]}>
            {rec.ties ? rec.wins + '-' + rec.losses + '-' + rec.ties : rec.wins + '-' + rec.losses}
          </Text>
          <DeckSprites archetype={tournament.deck} size={size.sprite.md} overlap={0.5} />
        </View>
      </View>
    </View>
  );
}

/** Round row content, space-between: number + opponent deck sprites (no names) on the left, the per-game letters as on the website (e.g. WLW) on the right. */
export function RoundRowBody({ round, share }: { round: Round; share?: boolean }) {
  const { colors } = useTheme();
  const rr = normalizeResult(convertGameResultsToRoundResult(round.result ?? []));
  const resultColor = rr === 'W' ? colors.rowWinTextStrong : rr === 'L' ? colors.rowLossTextStrong : rr === 'T' ? colors.rowTieTextStrong : undefined;
  const tp = share ? { allowFontScaling: false } : {};
  const fp = share ? shareTextProps.style : null;
  return (
    <View style={styles.round}>
      <View style={styles.roundNum}>
        <Text variant="subhead" weight="bold" {...tp} style={[resultColor ? { color: resultColor } : undefined, fp]}>
          {round.round_num}
        </Text>
      </View>
      <View style={styles.roundLeft}>
        {archetypeParts(round.deck).length ? (
          <DeckSprites archetype={round.deck} size={ROW_SPRITE} overlap={0.5} />
        ) : (
          <Text variant="subhead" weight="semibold" tone={round.match_end_reason ? 'primary' : 'tertiary'} numberOfLines={1} {...tp} style={fp}>
            {matchEndLabel(round.match_end_reason) ?? t('mobile.deck.unknown', 'Unknown deck')}
          </Text>
        )}
      </View>
      {/* Same as the website TournamentRound: result letters joined, bold, tracking-wider (0.05em), 16px, in the row result color. */}
      <Text weight="bold" {...tp} style={[styles.roundGames, resultColor ? { color: resultColor } : undefined, fp]}>
        {(round.result ?? []).join('')}
      </Text>
    </View>
  );
}

/** Result fill of a round row (the website's result fills). */
export function roundFill(round: Round, colors: ReturnType<typeof useTheme>['colors']) {
  const r = normalizeResult(convertGameResultsToRoundResult(round.result ?? []));
  return r === 'W' ? colors.rowWin : r === 'L' ? colors.rowLoss : r === 'T' ? colors.rowTie : colors.surface;
}

/**
 * Divider colour between round rows. Opaque equivalents of the iOS translucent separator blended over the
 * page background (black 22% on white, white 28% on #020817), the same values the Android list used.
 */
export const roundDividerColor = (dark: boolean) => (dark ? 'rgb(73,77,88)' : 'rgb(199,199,199)');

/**
 * A full round row: result fill, the row body, rounded outer corners on the first and last row of the
 * group, and a 1 pt divider under every row but the last. The list only hosts it (swipe actions, taps).
 */
export function TournamentRoundRow({ round, first, last, share }: { round: Round; first: boolean; last: boolean; share?: boolean }) {
  const { colors, dark } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: roundFill(round, colors) }, first && styles.first, last && styles.last]}>
      <RoundRowBody round={round} share={share} />
      {!last ? <View pointerEvents="none" style={[styles.divider, { backgroundColor: roundDividerColor(dark) }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heroWrap: { gap: space.sm, paddingBottom: space.sm },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingTop: space.xs },
  heroLeft: { flex: 1, minWidth: 0, gap: space.xxs },
  heroRight: { alignItems: 'flex-end', flexShrink: 0, gap: space.xs },
  heroRecord: { fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs },
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
  round: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  roundGames: { fontSize: 16, lineHeight: 16, letterSpacing: 0.8 },
  roundLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  roundNum: { width: size.roundNumber, height: size.roundNumber, borderRadius: size.roundNumber / 2, alignItems: 'center', justifyContent: 'center' },
  row: { paddingVertical: space.xs, paddingHorizontal: space.lg },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  // In normal flow below the content so the line is never lost to pixel rounding.
  divider: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 },
});
