import { useLocalSearchParams } from 'expo-router';

import { TournamentDetail } from '@/features/tournaments/tournament-detail';

export default function TournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TournamentDetail id={id} game="ptcg" />;
}
