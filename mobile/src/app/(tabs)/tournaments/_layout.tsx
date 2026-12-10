import { Stack } from 'expo-router';

import { tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';

export default function TournamentsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: 'Tournaments' }} />
      <Stack.Screen name="[id]" options={{ title: '', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
