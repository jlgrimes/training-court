import { StatsContent } from '@/features/stats/stats-view';
import { Screen } from '@/features/screen';
import { useMatchups } from '@/data/queries';

/** Stats tab: the website's /ptcg/stats page (Matchups) for iOS and Android. */
export default function StatsScreen() {
  const q = useMatchups();
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <StatsContent />
    </Screen>
  );
}
