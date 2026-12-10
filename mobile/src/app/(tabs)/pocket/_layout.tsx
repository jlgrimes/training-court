import { Stack } from 'expo-router';

import { tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';

export default function PocketLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: 'Pocket' }} />
      <Stack.Screen name="tournaments/[id]" options={{ title: '', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
