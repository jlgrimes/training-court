import { Stack } from 'expo-router';

import { detailScreenOptions, tabStackOptions } from '@/features/stack-options';
import { statsDeckLabel } from '@/features/stats/stats-view';
import { t } from '@/i18n';
import { useTheme } from '@/ui';

// Static / route-param header options only: the header is complete on the first frame.
export default function StatsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('sidebar.tcg.stats', 'Stats') }} />
      <Stack.Screen
        name="[deck]"
        options={({ route }) => ({
          ...detailScreenOptions(statsDeckLabel((route.params as { deck?: string } | undefined)?.deck)),
        })}
      />
    </Stack>
  );
}
