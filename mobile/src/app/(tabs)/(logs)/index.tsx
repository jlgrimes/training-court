import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useLogs, usePrefetch } from '@/data/queries';
import { importRequests } from '@/features/logs/import-events';
import { LogCard } from '@/features/logs/log-card';
import { LogDetailContent } from '@/features/logs/log-detail';
import { ImportButton, SavedToast, useQuickImport } from '@/features/logs/quick-import';
import { RecordSummary } from '@/features/logs/record-summary';
import { Screen } from '@/features/screen';
import { SplitProvider, useIsSplit } from '@/features/split';
import { groupByDay } from '@/lib/dates';
import { EmptyState, ErrorState, layout, LoadingState, SectionHeader, space, Text, useTheme } from '@/ui';

export default function LogsScreen() {
  const logs = useLogs();
  const quick = useQuickImport();
  const split = useIsSplit();
  const prefetch = usePrefetch();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => importRequests.subscribe(() => void quick.fromClipboard()), [quick]);
  // Warm the newest games' details so opening one shows content on the first frame.
  useEffect(() => {
    for (const l of (logs.data ?? []).slice(0, 15)) void prefetch.log(l.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs.data]);

  const current = selectedId && logs.data?.some((l) => l.id === selectedId) ? selectedId : (logs.data?.[0]?.id ?? null);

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
        {split ? null : <RecordSummary logs={logs.data} />}
        {groupByDay(logs.data, (l) => l.created_at).map((group) => (
          <Fragment key={group.title} title={group.title} count={group.data.length}>
            {group.data.map((log) => (
              <LogCard key={log.id} log={log} />
            ))}
          </Fragment>
        ))}
      </>
    );

  const list = (
    <Screen edges={split ? ['left'] : undefined} refreshing={logs.isRefetching} onRefresh={() => logs.refetch()}>
      <SavedToast quick={quick} />
      {quick.error ? (
        <Text variant="footnote" tone="loss">
          {quick.error}
        </Text>
      ) : null}
      {body}
    </Screen>
  );
  if (!split) return list;
  // Wide layout: list | detail, side by side (collapses back to the stack on regular iPhones).
  return (
    <SplitProvider value={{ selectedId: current, select: setSelectedId }}>
      <View style={styles.split}>
        <View style={[styles.sidebar, { width: Math.round(width * 0.46), borderRightColor: colors.border }]}>{list}</View>
        <ScrollView style={styles.detail} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.detailContent}>
          <SafeAreaView edges={['right']} style={styles.detailInner}>{current ? <LogDetailContent key={current} id={current} /> : null}</SafeAreaView>
        </ScrollView>
      </View>
    </SplitProvider>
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

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  sidebar: { borderRightWidth: StyleSheet.hairlineWidth },
  detail: { flex: 1 },
  detailInner: { gap: layout.rowGap },
  detailContent: { paddingHorizontal: layout.gutter, paddingTop: space.sm, paddingBottom: layout.tabBarClearance },
});
