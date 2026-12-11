import { Stack } from 'expo-router';

import { useLogs } from '@/data/queries';
import { HeaderButton } from '@/features/header-button';
import { LogCard } from '@/features/logs/log-card';
import { ImportButton, SavedToast, useQuickImport } from '@/features/logs/quick-import';
import { RecordSummary } from '@/features/logs/record-summary';
import { Screen } from '@/features/screen';
import { groupByDay } from '@/lib/dates';
import { EmptyState, ErrorState, LoadingState, SectionHeader, Text } from '@/ui';

export default function LogsScreen() {
  const logs = useLogs();
  const quick = useQuickImport();

  let body;
  if (logs.isPending) body = <LoadingState />;
  else if (logs.isError) body = <ErrorState message={logs.error.message} onRetry={() => logs.refetch()} />;
  else if (logs.data.length === 0)
    body = (
      <EmptyState
        sf="doc.on.clipboard"
        md="content_paste"
        title="No battle logs yet"
        message="Copy a game log from Pokémon TCG Live and import it here."
        action={<ImportButton quick={quick} hint />}
      />
    );
  else
    body = (
      <>
        <ImportButton quick={quick} />
        <RecordSummary logs={logs.data} />
        {groupByDay(logs.data, (l) => l.created_at).map((group) => (
          <Fragment key={group.title} title={group.title} count={group.data.length}>
            {group.data.map((log) => (
              <LogCard key={log.id} log={log} />
            ))}
          </Fragment>
        ))}
      </>
    );

  return (
    <>
      <Stack.Screen options={{ headerRight: () => <HeaderButton sf="plus" md="add" label="Import battle log" onPress={() => void quick.fromClipboard()} /> }} />
      <Screen refreshing={logs.isRefetching} onRefresh={() => logs.refetch()}>
        <SavedToast quick={quick} />
        {quick.error ? (
          <Text variant="footnote" tone="loss">
            {quick.error}
          </Text>
        ) : null}
        {body}
      </Screen>
    </>
  );
}

function Fragment({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <>
      <SectionHeader title={title} trailing={`${count} ${count === 1 ? 'game' : 'games'}`} />
      {children}
    </>
  );
}
