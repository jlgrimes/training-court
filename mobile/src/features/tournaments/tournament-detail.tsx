import { convertGameResultsToRoundResult, getRecordObj } from '@training-court/core';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDeleteRound, useTournament } from '@/data/queries';
import type { Game, Round } from '@/data/types';
import { NativeList } from '@/features/native-list';
import { useIsSplit } from '@/features/split';
import { Screen } from '@/features/screen';
import { NotesCard } from '@/features/notes/notes-card';
import { categoryLabel, matchEndLabel, nextRoundNumber, placementLabel } from '@/features/tournaments/labels';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, archetypeParts, Button, DeckSprites, EmptyState, ErrorState, LoadingState, normalizeResult, radius, ROW_SPRITE, size, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

/** Inset-grouped list side margin on iOS (pt). */
const LIST_MARGIN = 16;

function Chip({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: colors.accentSoft }]}>
      <Text variant="footnote" tone="accent" weight="semibold">
        {label}
      </Text>
    </View>
  );
}

/** Round row content, space-between: number + opponent deck sprites (no names) on the left, the per-game letters as on the website (e.g. WLW) on the right. */
function RoundRowBody({ round }: { round: Round }) {
  const { colors } = useTheme();
  const rr = normalizeResult(convertGameResultsToRoundResult(round.result ?? []));
  const resultColor = rr === 'W' ? colors.rowWinTextStrong : rr === 'L' ? colors.rowLossTextStrong : rr === 'T' ? colors.rowTieTextStrong : undefined;
  return (
    <View style={styles.round}>
      <View style={styles.roundNum}>
        <Text variant="subhead" weight="bold" style={resultColor ? { color: resultColor } : undefined}>
          {round.round_num}
        </Text>
      </View>
      <View style={styles.roundLeft}>
        {archetypeParts(round.deck).length ? (
          <DeckSprites archetype={round.deck} size={ROW_SPRITE} overlap={0.5} />
        ) : (
          <Text variant="subhead" weight="semibold" tone={round.match_end_reason ? 'primary' : 'tertiary'} numberOfLines={1}>
            {matchEndLabel(round.match_end_reason) ?? t('mobile.deck.unknown', 'Unknown deck')}
          </Text>
        )}
      </View>
      {/* Same as the website TournamentRound: result letters joined, bold, tracking-wider (0.05em), 16px, in the row result color. */}
      <Text weight="bold" style={[styles.roundGames, resultColor ? { color: resultColor } : undefined]}>
        {(round.result ?? []).join('')}
      </Text>
    </View>
  );
}

/** Tournament detail as a native list: hero card on top, one row per round (swipe Edit / Delete), Add round below. */
export function TournamentDetail({ id, game, edges }: { id: string; game: Game; edges?: ('left' | 'right')[] }) {
  const { width: windowWidth } = useWindowDimensions();
  const split = useIsSplit();
  const ins = useSafeAreaInsets();
  // The SwiftUI list lays this hosted header out at its content width, so a long name stays on one
  // line and pushes the record and sprite off screen. Size the header to the visible width instead:
  // window (or the 58% split detail pane) minus the list margins on both sides.
  const pane = split ? windowWidth - Math.round(windowWidth * 0.42) : windowWidth;
  // iPhone Duo portrait puts the tab bar in a rail on the right edge, reported as a right safe-area
  // inset (84pt); subtract the side insets or the header runs under the rail and gets clipped.
  const heroWidth = pane - (split ? 0 : ins.left) - ins.right - 2 * LIST_MARGIN;
  const query = useTournament(id, game);
  const delRound = useDeleteRound(game, id);

  if (query.isPending || query.isError || !query.data) {
    return (
      <Screen edges={edges}>
        {query.isPending ? <LoadingState /> : query.isError ? <ErrorState message={String(query.error.message)} onRetry={() => query.refetch()} /> : <EmptyState sf="trophy" md="emoji_events" title={t('mobile.tournaments.notFound', 'Tournament not found')} />}
      </Screen>
    );
  }
  const { tournament, rounds } = query.data;
  const rec = getRecordObj(rounds);
  const editRound = (r: Round) => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundId: r.id } });
  const addRound = () => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundNum: String(nextRoundNumber(rounds)) } });

  // Compact header arranged like the website's tournament page: name, date and chips on the left,
  // the record with the deck sprite under it on the right. No card, so the rounds start higher.
  const chips = [categoryLabel(tournament.category), placementLabel(tournament.placement), tournament.format].filter(Boolean) as string[];
  const hero = (
    <View style={[styles.heroWrap, { width: heroWidth }]}>
    <View style={styles.hero}>
      <View style={styles.heroLeft}>
        <Text variant="title2">
          {tournament.name}
        </Text>
        <Text variant="footnote" tone="secondary">
          {dateRangeLabel(tournament.date_from, tournament.date_to)}
        </Text>
        {chips.length ? (
          <View style={styles.chips}>
            {chips.map((c) => (
              <Chip key={c} label={c} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.heroRight}>
        <Text variant="title2" style={styles.heroRecord}>
          {rec.ties ? rec.wins + '-' + rec.losses + '-' + rec.ties : rec.wins + '-' + rec.losses}
        </Text>
        <DeckSprites archetype={tournament.deck} size={size.sprite.md} overlap={0.5} />
      </View>
    </View>
    <NotesCard notes={tournament.notes} target={{ kind: 'tournament', id: tournament.id }} />
    </View>
  );

  return (
    <NativeList
      edges={edges}
      header={hero}
      sections={[{ key: 'rounds', title: t('mobile.tournaments.rounds', 'Rounds'), trailing: rounds.length ? String(rounds.length) : undefined, data: rounds }]}
      keyOf={(r) => r.id}
      labelOf={(r) => `${t('tournaments.rounds.round', 'Round')} ${r.round_num}, ${archetypeLabel(r.deck, matchEndLabel(r.match_end_reason) ?? t('mobile.deck.unknownLower', 'unknown deck'))}, ${(r.result ?? []).join(' ')}`}
      resultOf={(r) => convertGameResultsToRoundResult(r.result ?? [])}
      renderRow={(r) => <RoundRowBody round={r} />}
      onPress={editRound}
      onEdit={editRound}
      separators
      onDelete={(r) => delRound.mutate(r.id)}
      deleteTitle={(r) => t('mobile.round.deleteTitle', 'Delete round {n}?', { n: r.round_num })}
      deleteMessage={() => t('mobile.round.deleteMessage', "This round's result and deck will be removed.")}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      footer={
        <>
          {!rounds.length ? <EmptyState sf="list.number" md="format_list_numbered" title={t('mobile.tournaments.noRounds', 'No rounds yet')} message={t('mobile.tournaments.noRoundsMessage', 'Log each round as you play.')} /> : null}
          <Button title={t('mobile.round.addN', 'Add round {n}', { n: nextRoundNumber(rounds) })} variant="glass" onPress={addRound} />
        </>
      }
    />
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
});
