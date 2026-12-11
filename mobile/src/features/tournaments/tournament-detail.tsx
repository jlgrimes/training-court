import { convertGameResultsToRoundResult, getRecordObj } from '@training-court/core';
import { router, Stack } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTournament } from '@/data/queries';
import type { Game, Round } from '@/data/types';
import { HeaderButton } from '@/features/header-button';
import { Screen } from '@/features/screen';
import { categoryLabel, placementLabel } from '@/features/tournaments/labels';
import { t } from '@/i18n';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, archetypeNames, Button, Card, DeckSprites, EmptyState, ErrorState, GameColumns, hairline, LoadingState, normalizeResult, PressableCard, radius, ResultBadge, SectionHeader, size, space, StatTile, Text, useTheme } from '@/ui';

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

function RoundRow({ round, onPress, showGames }: { round: Round; onPress: () => void; showGames: boolean }) {
  const { colors } = useTheme();
  const compact = useWindowDimensions().width < COMPACT_WIDTH;
  const names = archetypeNames(round.deck).slice(0, 2);
  // Website round rows: tinted by the round result, with the result letters in the matching color.
  const rr = normalizeResult(convertGameResultsToRoundResult(round.result ?? []));
  const resultColor = rr === 'W' ? colors.rowWinTextStrong : rr === 'L' ? colors.rowLossTextStrong : rr === 'T' ? colors.rowTieTextStrong : undefined;
  return (
    <PressableCard onPress={onPress} result={rr} style={styles.round}>
      <View style={styles.roundNum}>
        <Text variant="subhead" weight="bold" style={resultColor ? { color: resultColor } : undefined}>
          {round.round_num}
        </Text>
      </View>
      <DeckSprites archetype={round.deck} size={size.sprite.sm} fixed={!compact} />
      {/* One Pokémon per line, truncated: narrow rows never break a name mid-word. */}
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
      {/* Fixed-width right-hand columns: game 1/2/3 chips, then the round result pill. */}
      {showGames ? <GameColumns results={round.result ?? []} /> : null}
      <ResultBadge result={convertGameResultsToRoundResult(round.result ?? [])} size="lg" />
    </PressableCard>
  );
}

export function TournamentDetail({ id, game }: { id: string; game: Game }) {
  const { colors } = useTheme();
  const query = useTournament(id, game);
  const title = query.data?.tournament.name ?? '';

  let body;
  if (query.isPending) body = <LoadingState />;
  else if (query.isError) body = <ErrorState message={String(query.error.message)} onRetry={() => query.refetch()} />;
  else if (!query.data) body = <EmptyState sf="trophy" md="emoji_events" title="Tournament not found" />;
  else {
    const { tournament, rounds } = query.data;
    const rec = getRecordObj(rounds);
    const games = rounds.flatMap((r) => r.result ?? []);
    const gameWins = games.filter((g) => g === 'W').length;
    body = (
      <>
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
        <SectionHeader title="Rounds" trailing={rounds.length ? `${rounds.length}` : undefined} />
        {rounds.map((r) => (
          <RoundRow key={r.id} round={r} showGames={rounds.some((x) => (x.result?.length ?? 0) > 1)} onPress={() => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundId: r.id } })} />
        ))}
        {!rounds.length ? <EmptyState sf="list.number" md="format_list_numbered" title="No rounds yet" message="Log each round as you play." /> : null}
        <Button title={'Add round ' + (rounds.length + 1)} variant="glass" onPress={() => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundNum: String(rounds.length + 1) } })} />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title, headerLargeTitleEnabled: false, headerRight: query.data ? () => <HeaderButton sf="pencil" md="edit" label="Edit tournament" onPress={() => router.push({ pathname: '/tournament-edit', params: { game, id } })} /> : undefined }} />
      <Screen refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
        {body}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xs, marginTop: space.sm },
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
  stats: { flexDirection: 'row', gap: space.lg, marginTop: space.lg, paddingTop: space.lg, alignSelf: 'stretch', borderTopWidth: hairline },
  round: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  roundNum: { width: size.roundNumber, height: size.roundNumber, borderRadius: size.roundNumber / 2, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: space.xxs },
});
