import { Stack } from 'expo-router';

import { detailScreenOptions, tabStackOptions } from '@/features/stack-options';
import { t } from '@/i18n';
import { archetypeLabel, useTheme } from '@/ui';

// Static / route-param header options only: the header is complete on the first frame.
export default function StatsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('sidebar.tcg.stats', 'Stats') }} />
      <Stack.Screen
        name="[deck]"
        options={({ route }) => ({
          ...detailScreenOptions(archetypeLabel((route.params as { deck?: string } | undefined)?.deck)),
        })}
      />
    </Stack>
  );
}
