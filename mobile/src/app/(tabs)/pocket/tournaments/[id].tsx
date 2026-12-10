import { useLocalSearchParams } from 'expo-router';

import { TournamentDetail } from '@/features/tournaments/tournament-detail';

export default function PocketTournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TournamentDetail id={id} game="pocket" />;
}
