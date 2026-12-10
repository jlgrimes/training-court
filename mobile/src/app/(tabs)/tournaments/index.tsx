import { router, Stack } from 'expo-router';

import { useTournaments } from '@/data/queries';
import { HeaderButton } from '@/features/header-button';
import { t } from '@/i18n';
import { Screen } from '@/features/screen';
import { TournamentCard } from '@/features/tournaments/tournament-card';
import { Button, EmptyState, ErrorState, LoadingState, SectionHeader } from '@/ui';

const newTournament = () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg' } });

export default function TournamentsScreen() {
  const q = useTournaments('ptcg');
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
  return (
    <>
    <Stack.Screen options={{ headerRight: () => <HeaderButton sf="plus" md="add" label={t('tournaments.newTournament', 'New Tournament')} onPress={newTournament} /> }} />
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      {body}
    </Screen>
    </>
  );
}
