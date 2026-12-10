import { Stack } from 'expo-router';

import { tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';

export default function LogsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: 'Battle Logs' }} />
      <Stack.Screen name="logs/[id]" options={{ title: '', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
