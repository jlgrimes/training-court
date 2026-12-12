import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { usePrefetch, useTournaments } from '@/data/queries';
import { t } from '@/i18n';
import { Screen } from '@/features/screen';
import { SplitProvider, useIsSplit } from '@/features/split';
import { TournamentCard } from '@/features/tournaments/tournament-card';
import { TournamentDetail } from '@/features/tournaments/tournament-detail';
import { Button, EmptyState, ErrorState, layout, LoadingState, SectionHeader, space, useTheme } from '@/ui';

const newTournament = () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg' } });

export default function TournamentsScreen() {
  const q = useTournaments('ptcg');
  const split = useIsSplit();
  const prefetch = usePrefetch();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    for (const x of (q.data ?? []).slice(0, 10)) void prefetch.tournament(x.id, 'ptcg');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);
  const current = selectedId && q.data?.some((x) => x.id === selectedId) ? selectedId : (q.data?.[0]?.id ?? null);

  let body;
  if (q.isPending) body = <LoadingState />;
  else if (q.isError) body = <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  else if (q.data.length === 0) body = <EmptyState sf="trophy" md="emoji_events" title="No tournaments yet" message={t('tournaments.empty.description', 'You can add past, current, or future tournaments.')} action={<Button title={t('tournaments.newTournament', 'New Tournament')} onPress={newTournament} />} />;
  else {
    const year = (t: { date_from: string }) => t.date_from.slice(0, 4);
    const years = [...new Set(q.data.map(year))];
    body = years.map((y) => {
      const list = q.data.filter((t) => year(t) === y);
      return [
        <SectionHeader key={`h-${y}`} title={y} trailing={`${list.length}`} />,
        ...list.map((t) => <TournamentCard key={t.id} tournament={t} game="ptcg" />),
      ];
    });
  }
  const list = (
    <Screen edges={split ? ['left'] : undefined} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      {body}
    </Screen>
  );
  if (!split) return list;
  return (
    <SplitProvider value={{ selectedId: current, select: setSelectedId }}>
      <View style={styles.split}>
        <View style={[styles.sidebar, { width: Math.round(width * 0.46), borderRightColor: colors.border }]}>{list}</View>
        <ScrollView style={styles.detail} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.detailContent}>
          <SafeAreaView edges={['right']} style={styles.detailInner}>{current ? <TournamentDetail key={current} id={current} game="ptcg" /> : null}</SafeAreaView>
        </ScrollView>
      </View>
    </SplitProvider>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  sidebar: { borderRightWidth: StyleSheet.hairlineWidth },
  detail: { flex: 1 },
  detailInner: { gap: layout.rowGap },
  detailContent: { paddingHorizontal: layout.gutter, paddingTop: space.sm, paddingBottom: layout.tabBarClearance, gap: layout.rowGap },
});
