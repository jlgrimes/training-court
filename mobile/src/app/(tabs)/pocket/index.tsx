import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePocketGames, useTournaments } from '@/data/queries';
import type { PocketGame } from '@/data/types';
import { Screen } from '@/features/screen';
import { TournamentCard } from '@/features/tournaments/tournament-card';
import { groupByDay } from '@/lib/dates';
import { archetypeLabel, Button, Card, DeckSprites, EmptyState, ErrorState, LoadingState, ResultBadge, SectionHeader, Segmented, space, StatTile, Text } from '@/ui';

type Tab = 'games' | 'tournaments';

function PocketGameRow({ game }: { game: PocketGame }) {
  return (
    <Card style={styles.row}>
      <View style={styles.sprites}>
        <DeckSprites archetype={game.deck} size={36} />
        <Text variant="caption" tone="tertiary" weight="700">
          VS
        </Text>
        <DeckSprites archetype={game.opp_deck} size={36} />
      </View>
      <View style={styles.flex}>
        <Text variant="headline" numberOfLines={1}>
          {archetypeLabel(game.opp_deck)}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          with {archetypeLabel(game.deck)}
        </Text>
      </View>
      <ResultBadge result={game.result} />
    </Card>
  );
}

function Games() {
  const q = usePocketGames();
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (q.data.length === 0) return <EmptyState sf="iphone.gen3" md="smartphone" title="No Pocket games yet" message="Pocket games you log on trainingcourt.app show up here." />;
  const w = q.data.filter((g) => g.result === 'W').length;
  return (
    <>
      <Card style={styles.summary}>
        <StatTile label="Record" value={`${w}-${q.data.length - w}`} caption={`${q.data.length} games`} />
        <StatTile label="Win rate" value={`${Math.round((w / q.data.length) * 100)}%`} tone="accent" />
      </Card>
      {groupByDay(q.data, (g) => g.created_at).map((group) => [
        <SectionHeader key={`h-${group.title}`} title={group.title} trailing={`${group.data.length}`} />,
        ...group.data.map((g) => <PocketGameRow key={g.id} game={g} />),
      ])}
    </>
  );
}

function Tournaments() {
  const q = useTournaments('pocket');
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const add = <Button title="New tournament" variant="glass" onPress={() => router.push({ pathname: '/tournament-edit', params: { game: 'pocket' } })} />;
  if (q.data.length === 0) return <EmptyState sf="trophy" md="emoji_events" title="No Pocket tournaments yet" action={add} />;
  return (
    <>
      {add}
      {q.data.map((t) => (
        <TournamentCard key={t.id} tournament={t} game="pocket" />
      ))}
    </>
  );
}

export default function PocketScreen() {
  const [tab, setTab] = useState<Tab>('games');
  return (
    <Screen>
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'games', label: 'Games' },
          { value: 'tournaments', label: 'Tournaments' },
        ]}
      />
      <View style={styles.spacer} />
      {tab === 'games' ? <Games /> : <Tournaments />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  sprites: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1, gap: 2 },
  summary: { flexDirection: 'row', gap: space.lg },
  spacer: { height: space.sm },
});
