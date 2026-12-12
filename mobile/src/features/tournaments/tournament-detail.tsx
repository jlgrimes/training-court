import { convertGameResultsToRoundResult, getRecordObj } from '@training-court/core';
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDeleteRound, useTournament } from '@/data/queries';
import type { Game, Round } from '@/data/types';
import { NativeList } from '@/features/native-list';
import { Screen } from '@/features/screen';
import { categoryLabel, placementLabel } from '@/features/tournaments/labels';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, archetypeNames, Button, Card, DeckSprites, EmptyState, ErrorState, GameColumns, hairline, LoadingState, normalizeResult, radius, ResultBadge, size, space, StatTile, Text, useTheme } from '@/ui';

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

/** Below this width (iPhone Duo, split view) round rows drop the reserved sprite-pair width to keep names readable. */
const COMPACT_WIDTH = 380;

/** Round row content: number (in the result color), deck sprites + names, game 1/2/3 chips and the round result pill. */
function RoundRowBody({ round, showGames }: { round: Round; showGames: boolean }) {
  const { colors } = useTheme();
  const compact = useWindowDimensions().width < COMPACT_WIDTH;
  const names = archetypeNames(round.deck).slice(0, 2);
  const rr = normalizeResult(convertGameResultsToRoundResult(round.result ?? []));
  const resultColor = rr === 'W' ? colors.rowWinTextStrong : rr === 'L' ? colors.rowLossTextStrong : rr === 'T' ? colors.rowTieTextStrong : undefined;
  return (
    <View style={styles.round}>
      <View style={styles.roundNum}>
        <Text variant="subhead" weight="bold" style={resultColor ? { color: resultColor } : undefined}>
          {round.round_num}
        </Text>
      </View>
      <DeckSprites archetype={round.deck} size={size.sprite.sm} fixed={!compact} />
      <View style={styles.flex}>
        {names.length ? (
          names.map((n) => (
            <Text key={n} variant="subhead" weight="semibold" numberOfLines={1}>
              {n}
            </Text>
          ))
        ) : (
          <Text variant="subhead" weight="semibold" tone={round.match_end_reason ? 'primary' : 'tertiary'} numberOfLines={1}>
            {round.match_end_reason ?? 'Unknown deck'}
          </Text>
        )}
        {round.match_end_reason && names.length ? (
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {round.match_end_reason}
          </Text>
        ) : null}
      </View>
      {showGames ? <GameColumns results={round.result ?? []} /> : null}
      <ResultBadge result={convertGameResultsToRoundResult(round.result ?? [])} size="lg" />
    </View>
  );
}

/** Tournament detail as a native list: hero card on top, one row per round (swipe Edit / Delete), Add round below. */
export function TournamentDetail({ id, game, edges }: { id: string; game: Game; edges?: ('left' | 'right')[] }) {
  const { colors } = useTheme();
  const query = useTournament(id, game);
  const delRound = useDeleteRound(game, id);

  if (query.isPending || query.isError || !query.data) {
    return (
      <Screen edges={edges}>
        {query.isPending ? <LoadingState /> : query.isError ? <ErrorState message={String(query.error.message)} onRetry={() => query.refetch()} /> : <EmptyState sf="trophy" md="emoji_events" title="Tournament not found" />}
      </Screen>
    );
  }
  const { tournament, rounds } = query.data;
  const rec = getRecordObj(rounds);
  const games = rounds.flatMap((r) => r.result ?? []);
  const gameWins = games.filter((g) => g === 'W').length;
  const showGames = rounds.some((x) => (x.result?.length ?? 0) > 1);
  const editRound = (r: Round) => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundId: r.id } });
  const addRound = () => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundNum: String(rounds.length + 1) } });

  const hero = (
    <Card style={styles.hero}>
      <DeckSprites archetype={tournament.deck} size={size.sprite.xl} />
      <Text variant="title2" align="center">
        {tournament.name}
      </Text>
      <Text variant="subhead" tone="secondary" align="center" numberOfLines={1}>
        {archetypeLabel(tournament.deck, 'Deck hidden')}
      </Text>
      <Text variant="footnote" tone="tertiary" align="center">
        {dateRangeLabel(tournament.date_from, tournament.date_to)}
      </Text>
      <View style={styles.chips}>
        {[placementLabel(tournament.placement), tournament.format, categoryLabel(tournament.category)].filter(Boolean).map((c) => (
          <Chip key={c as string} label={c as string} />
        ))}
      </View>
      <View style={[styles.stats, { borderTopColor: colors.border }]}>
        <StatTile label="Record" value={rec.ties ? `${rec.wins}-${rec.losses}-${rec.ties}` : `${rec.wins}-${rec.losses}`} />
        <StatTile label="Game wins" value={games.length ? `${Math.round((gameWins / games.length) * 100)}%` : '–'} tone="accent" />
      </View>
    </Card>
  );

  return (
    <NativeList
      edges={edges}
      header={hero}
      sections={[{ key: 'rounds', title: 'Rounds', trailing: rounds.length ? String(rounds.length) : undefined, data: rounds }]}
      keyOf={(r) => r.id}
      labelOf={(r) => `Round ${r.round_num}, ${archetypeLabel(r.deck, r.match_end_reason ?? 'unknown deck')}, ${(r.result ?? []).join(' ')}`}
      resultOf={(r) => convertGameResultsToRoundResult(r.result ?? [])}
      renderRow={(r) => <RoundRowBody round={r} showGames={showGames} />}
      onPress={editRound}
      onEdit={editRound}
      onDelete={(r) => delRound.mutate(r.id)}
      deleteTitle={(r) => 'Delete round ' + r.round_num + '?'}
      deleteMessage={() => "This round's result and deck will be removed."}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      footer={
        <>
          {!rounds.length ? <EmptyState sf="list.number" md="format_list_numbered" title="No rounds yet" message="Log each round as you play." /> : null}
          <Button title={'Add round ' + (rounds.length + 1)} variant="glass" onPress={addRound} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xs, marginTop: space.sm },
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
  stats: { flexDirection: 'row', gap: space.lg, marginTop: space.lg, paddingTop: space.lg, alignSelf: 'stretch', borderTopWidth: hairline },
  round: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  roundNum: { width: size.roundNumber, height: size.roundNumber, borderRadius: size.roundNumber / 2, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: space.xxs },
});
