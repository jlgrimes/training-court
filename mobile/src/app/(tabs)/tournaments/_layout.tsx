import { Stack } from 'expo-router';

import { tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';
import { t } from '@/i18n';

export default function TournamentsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('tournaments.header', 'Tournaments') }} />
      <Stack.Screen name="[id]" options={{ title: '', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
