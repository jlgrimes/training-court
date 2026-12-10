import { convertGameResultsToRoundResult, getRecordObj } from '@training-court/core';
import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useTournament } from '@/data/queries';
import type { Game, Round } from '@/data/types';
import { Screen } from '@/features/screen';
import { dateRangeLabel } from '@/lib/dates';
import { archetypeLabel, Card, DeckSprites, EmptyState, ErrorState, GameResults, LoadingState, ResultBadge, SectionHeader, space, StatTile, Text, useTheme } from '@/ui';

function Chip({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: colors.accentSoft }]}>
      <Text variant="footnote" tone="accent" weight="600">
        {label}
      </Text>
    </View>
  );
}

function RoundRow({ round }: { round: Round }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.round}>
      <View style={[styles.roundNum, { backgroundColor: colors.surfaceMuted }]}>
        <Text variant="footnote" weight="800" rounded>
          R{round.round_num}
        </Text>
      </View>
      <DeckSprites archetype={round.deck} size={36} />
      <View style={styles.flex}>
        <Text variant="headline" numberOfLines={1}>
          {archetypeLabel(round.deck)}
        </Text>
        {round.result.length > 1 ? <GameResults results={round.result} /> : null}
      </View>
      <ResultBadge result={convertGameResultsToRoundResult(round.result ?? [])} size="lg" />
    </Card>
  );
}

export function TournamentDetail({ id, game }: { id: string; game: Game }) {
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
          <DeckSprites archetype={tournament.deck} size={76} />
          <Text variant="title2" style={styles.center}>
            {tournament.name}
          </Text>
          <Text variant="subhead" tone="secondary">
            {dateRangeLabel(tournament.date_from, tournament.date_to)} · {archetypeLabel(tournament.deck, 'Deck hidden')}
          </Text>
          <View style={styles.chips}>
            {[tournament.placement, tournament.format, tournament.category].filter(Boolean).map((c) => (
              <Chip key={c as string} label={c as string} />
            ))}
          </View>
          <View style={styles.stats}>
            <StatTile label="Record" value={rec.ties ? `${rec.wins}-${rec.losses}-${rec.ties}` : `${rec.wins}-${rec.losses}`} />
            <StatTile label="Rounds" value={String(rounds.length)} />
            <StatTile label="Game wins" value={games.length ? `${Math.round((gameWins / games.length) * 100)}%` : '–'} tone="accent" />
          </View>
        </Card>
        <SectionHeader title="Rounds" trailing={rounds.length ? `${rounds.length}` : undefined} />
        {rounds.length ? rounds.map((r) => <RoundRow key={r.id} round={r} />) : <EmptyState sf="list.number" md="format_list_numbered" title="No rounds yet" message="Add rounds on trainingcourt.app for now." />}
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title, headerLargeTitleEnabled: false }} />
      <Screen refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
        {body}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  center: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xs },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  stats: { flexDirection: 'row', gap: space.md, marginTop: space.md, alignSelf: 'stretch', paddingHorizontal: space.sm },
  round: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  roundNum: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 4 },
});
