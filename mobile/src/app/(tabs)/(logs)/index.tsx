import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDeleteLog, useLogs, usePrefetch } from '@/data/queries';
import type { LogListItem } from '@/data/types';
import { importRequests } from '@/features/logs/import-events';
import { logA11yLabel, LogRowBody, logTitle } from '@/features/logs/log-card';
import { LogDetailContent, openLogDecks } from '@/features/logs/log-detail';
import { ImportButton, SavedToast, useQuickImport } from '@/features/logs/quick-import';
import { RecordSummary } from '@/features/logs/record-summary';
import { NativeList } from '@/features/native-list';
import { Screen } from '@/features/screen';
import { useIsSplit } from '@/features/split';
import { groupByDay } from '@/lib/dates';
import { EmptyState, ErrorState, layout, LoadingState, space, Text, useTheme } from '@/ui';

export default function LogsScreen() {
  const logs = useLogs();
  const quick = useQuickImport();
  const split = useIsSplit();
  const prefetch = usePrefetch();
  const del = useDeleteLog();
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
  const edges: ('left' | 'right')[] | undefined = split ? ['left'] : undefined;

  const notices = (
    <>
      <SavedToast quick={quick} />
      {quick.error ? (
        <Text variant="footnote" tone="loss">
          {quick.error}
        </Text>
      ) : null}
    </>
  );

  let list;
  if (logs.isPending || logs.isError || logs.data.length === 0) {
    list = (
      <Screen edges={edges} refreshing={logs.isRefetching} onRefresh={() => logs.refetch()}>
        {notices}
        {logs.isPending ? (
          <LoadingState />
        ) : logs.isError ? (
          <ErrorState message={logs.error.message} onRetry={() => logs.refetch()} />
        ) : (
          <EmptyState sf="doc.on.clipboard" md="content_paste" title="No battle logs yet" message="Copy a game log from Pokémon TCG Live and import it here." action={<ImportButton quick={quick} hint />} />
        )}
      </Screen>
    );
  } else {
    list = (
      <NativeList<LogListItem>
        edges={edges}
        header={
          <>
            {notices}
            <ImportButton quick={quick} />
            {split ? null : <RecordSummary logs={logs.data} />}
          </>
        }
        sections={groupByDay(logs.data, (l) => l.created_at).map((g) => ({ key: g.title, title: g.title, trailing: `${g.data.length} ${g.data.length === 1 ? 'game' : 'games'}`, data: g.data }))}
        keyOf={(l) => l.id}
        labelOf={logA11yLabel}
        resultOf={(l) => l.result}
        renderRow={(l) => <LogRowBody log={l} compact={split} />}
        selectedId={split ? current : null}
        onPressIn={(l) => void prefetch.log(l.id)}
        onPress={(l) => (split ? setSelectedId(l.id) : router.push({ pathname: '/logs/[id]', params: { id: l.id, title: logTitle(l.opp_archetype) } }))}
        onEdit={(l) => openLogDecks(l.id)}
        editLabel="Edit decks"
        onDelete={(l) => del.mutate(l.id)}
        deleteTitle={() => 'Delete this battle log?'}
        deleteMessage={(l) => `${logTitle(l.opp_archetype)} will be removed from Training Court on every device.`}
        refreshing={logs.isRefetching}
        onRefresh={() => logs.refetch()}
      />
    );
  }

  if (!split) return list;
  // iPhone Duo in landscape: list | detail columns, like NavigationSplitView.
  return (
    <View style={styles.split}>
      <View style={[styles.sidebar, { width: Math.round(width * 0.42), borderRightColor: colors.border }]}>{list}</View>
      <ScrollView style={styles.detail} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.detailContent}>
        <SafeAreaView edges={['right']}>{current ? <LogDetailContent key={current} id={current} /> : null}</SafeAreaView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  sidebar: { borderRightWidth: StyleSheet.hairlineWidth },
  detail: { flex: 1 },
  detailContent: { paddingHorizontal: layout.gutter, paddingTop: space.sm, paddingBottom: layout.tabBarClearance },
});
