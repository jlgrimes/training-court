import { Stack, useLocalSearchParams } from 'expo-router';

import { TournamentDetail } from '@/features/tournaments/tournament-detail';

export default function TournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string; title?: string }>();
  return (
    <>
      {/* The tournament name is the heading in the compact header, so the nav bar stays untitled. */}
      <Stack.Screen options={{ title: '' }} />
      <TournamentDetail id={id} game="ptcg" />
    </>
  );
}
