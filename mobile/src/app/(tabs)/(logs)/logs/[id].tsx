import { Stack, useLocalSearchParams } from 'expo-router';

import { useLog } from '@/data/queries';
import { logTitle } from '@/features/logs/log-card';
import { LogDetailContent } from '@/features/logs/log-detail';
import { Screen } from '@/features/screen';

export default function LogDetailScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  return (
    <>
      {/* The title normally arrives as a route param (set by the row before the push), so the header is complete on the first frame. */}
      {title ? null : <LogTitleFallback id={id} />}
      <Screen>
        <LogDetailContent id={id} />
      </Screen>
    </>
  );
}

function LogTitleFallback({ id }: { id: string }) {
  const log = useLog(id);
  return log.data ? <Stack.Screen options={{ title: logTitle(log.data.opp_archetype) }} /> : null;
}
