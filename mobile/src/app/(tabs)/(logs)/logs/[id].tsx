import { useLocalSearchParams } from 'expo-router';

import { LogDetailContent } from '@/features/logs/log-detail';
import { Screen } from '@/features/screen';

/** No "vs <deck>" header title: the matchup graphic at the top of the page already shows both decks. */
export default function LogDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen>
      <LogDetailContent id={id} />
    </Screen>
  );
}
