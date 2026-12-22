import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDeleteTournament, useFlag, usePrefetch, useTournaments } from '@/data/queries';
import type { TournamentWithRecord } from '@/data/types';
import { t } from '@/i18n';
import { AccountHint } from '@/features/account-hint';
import { NativeList } from '@/features/native-list';
import { Screen } from '@/features/screen';
import { useIsSplit } from '@/features/split';
import { TournamentRowBody } from '@/features/tournaments/tournament-card';
import { hasWrapped, WrappedBanner } from '@/features/wrapped/wrapped-banner';
import { TournamentDetail } from '@/features/tournaments/tournament-detail';
import { archetypeLabel, Button, EmptyState, ErrorState, hairline, LoadingState, useTheme } from '@/ui';

const newTournament = () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg' } });

export default function TournamentsScreen() {
  const q = useTournaments('ptcg');
  const split = useIsSplit();
  const prefetch = usePrefetch();
  const del = useDeleteTournament('ptcg');
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const wrapped = useFlag('tc-wrapped', hasWrapped((q.data ?? []).filter((x) => x.roundCount > 0).map((x) => x.date_from))).on;
  // Warm the newest tournaments' details (not on Android: rows still prefetch on press-in).
  useEffect(() => {
    if (Platform.OS === 'android') return;
    for (const x of (q.data ?? []).slice(0, 10)) void prefetch.tournament(x.id, 'ptcg');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);
  const current = selectedId && q.data?.some((x) => x.id === selectedId) ? selectedId : (q.data?.[0]?.id ?? null);
  const edges: ('left' | 'right')[] | undefined = split ? ['left'] : undefined;

  let list;
  if (q.isPending || q.isError || q.data.length === 0) {
    list = (
      <Screen edges={edges} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        {q.isPending ? (
          <LoadingState />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : (
          <>
            <EmptyState name="trophy" title={t('mobile.tournaments.empty', 'No tournaments yet')} message={t('tournaments.empty.description', 'You can add past, current, or future tournaments.')} action={<Button title={t('tournaments.newTournament', 'New Tournament')} onPress={newTournament} />} />
            <AccountHint />
          </>
        )}
      </Screen>
    );
  } else {
    const year = (x: { date_from: string }) => x.date_from.slice(0, 4);
    const years = [...new Set(q.data.map(year))];
    list = (
      <NativeList<TournamentWithRecord>
        edges={edges}
        cardRows
        header={wrapped ? <WrappedBanner deck={q.data[0].deck} /> : undefined}
        sections={years.map((y) => {
          const data = q.data.filter((x) => year(x) === y);
          return { key: y, title: y, trailing: String(data.length), data };
        })}
        keyOf={(x) => x.id}
        labelOf={(x) => `${x.name}, ${archetypeLabel(x.deck, t('mobile.deck.none', 'no deck'))}, ${x.roundCount ? x.record : t('mobile.tournaments.noRoundsA11y', 'no rounds')}`}
        renderRow={(x) => <TournamentRowBody tournament={x} compact={split} />}
        selectedId={split ? current : null}
        onPressIn={(x) => void prefetch.tournament(x.id, 'ptcg')}
        onPress={(x) => (split ? setSelectedId(x.id) : router.push({ pathname: '/tournaments/[id]', params: { id: x.id, title: x.name } }))}
        onEdit={(x) => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg', id: x.id } })}
        onDelete={(x) => del.mutate(x.id)}
        deleteTitle={(x) => t('mobile.common.deleteNamed', 'Delete {name}?', { name: x.name })}
        deleteMessage={() => t('mobile.tournaments.deleteMessage', "The tournament and all of its rounds will be deleted. This can't be undone.")}
        refreshing={q.isRefetching}
        onRefresh={() => q.refetch()}
      />
    );
  }
  if (!split) return list;
  return (
    <View style={styles.split}>
      <View style={[styles.sidebar, { width: Math.round(width * 0.42), borderRightColor: colors.border }]}>{list}</View>
      <View style={styles.detail}>{current ? <TournamentDetail key={current} id={current} game="ptcg" edges={['right']} /> : null}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  sidebar: { borderRightWidth: hairline },
  detail: { flex: 1 },
});
