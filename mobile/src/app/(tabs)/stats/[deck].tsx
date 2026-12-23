import { useLocalSearchParams } from 'expo-router';

import { DeckStatsContent } from '@/features/stats/stats-view';
import { Screen } from '@/features/screen';

export default function DeckStatsScreen() {
  const { deck } = useLocalSearchParams<{ deck: string }>();
  return (
    <Screen>
      <DeckStatsContent deck={deck} />
    </Screen>
  );
}
