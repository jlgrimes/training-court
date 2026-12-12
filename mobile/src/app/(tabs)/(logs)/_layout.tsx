import { Stack } from 'expo-router';

import { HeaderButton } from '@/features/header-button';
import { importRequests } from '@/features/logs/import-events';
import { tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';
import { t } from '@/i18n';

// Every header option is static or comes from route params, so the native header is complete
// before the screen's first frame (nothing is set from an effect after data loads).
export default function LogsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('sidebar.tcg.battleLogs', 'Battle Logs'), headerRight: () => <HeaderButton sf="plus" md="add" label="Import battle log" onPress={importRequests.emit} /> }} />
      <Stack.Screen name="logs/[id]" options={({ route }) => ({ title: (route.params as { title?: string } | undefined)?.title ?? '', headerLargeTitleEnabled: false })} />
    </Stack>
  );
}
