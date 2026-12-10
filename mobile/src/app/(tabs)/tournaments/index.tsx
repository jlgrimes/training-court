import { useTournaments } from '@/data/queries';
import { Screen } from '@/features/screen';
import { TournamentCard } from '@/features/tournaments/tournament-card';
import { EmptyState, ErrorState, LoadingState, SectionHeader } from '@/ui';

export default function TournamentsScreen() {
  const q = useTournaments('ptcg');
  let body;
  if (q.isPending) body = <LoadingState />;
  else if (q.isError) body = <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  else if (q.data.length === 0) body = <EmptyState sf="trophy" md="emoji_events" title="No tournaments yet" message="Tournaments you add on trainingcourt.app show up here." />;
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
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      {body}
    </Screen>
  );
}
