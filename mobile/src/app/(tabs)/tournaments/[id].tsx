import { Stack, useLocalSearchParams } from 'expo-router';

import { useTournament } from '@/data/queries';
import { Screen } from '@/features/screen';
import { TournamentDetail } from '@/features/tournaments/tournament-detail';

export default function TournamentScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const q = useTournament(id, 'ptcg');
  return (
    <>
      {/* Deep links only: rows pass the title as a param so the header never changes after the push. */}
      {!title && q.data ? <Stack.Screen options={{ title: q.data.tournament.name }} /> : null}
      <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        <TournamentDetail id={id} game="ptcg" />
      </Screen>
    </>
  );
}
