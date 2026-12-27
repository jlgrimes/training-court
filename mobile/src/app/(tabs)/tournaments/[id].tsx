import { Stack, useLocalSearchParams } from 'expo-router';
import { Platform } from 'react-native';

import { TournamentDetail } from '@/features/tournaments/tournament-detail';

export default function TournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string; title?: string }>();
  return (
    <>
      {/* The tournament name is the heading in the compact header, so the nav bar stays untitled. */}
      <Stack.Screen options={{ title: Platform.OS === 'android' ? 'Tournament' : '' }} />
      <TournamentDetail id={id} game="ptcg" />
    </>
  );
}
