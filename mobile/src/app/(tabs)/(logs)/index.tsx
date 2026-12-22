import { localDay } from '@training-court/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDeleteLog, useFlag, useLogList, usePrefetch } from '@/data/queries';
import type { LogListItem } from '@/data/types';
import { AccountHint } from '@/features/account-hint';
import { importRequests } from '@/features/logs/import-events';
import { logA11yLabel, LogRowBody, logTitle } from '@/features/logs/log-card';
import { LogDetailContent, openLogDecks } from '@/features/logs/log-detail';
import { SavedToast, useQuickImport } from '@/features/logs/quick-import';
import { NativeList } from '@/features/native-list';
import { Screen } from '@/features/screen';
import { useIsSplit } from '@/features/split';
import { hasWrapped, WrappedBanner } from '@/features/wrapped/wrapped-banner';
import { groupByDay } from '@/lib/dates';
import { EmptyState, ErrorState, hairline, layout, LoadingState, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

export default function LogsScreen() {
  const logs = useLogList();
  const quick = useQuickImport();
  const split = useIsSplit();
  const prefetch = usePrefetch();
  const del = useDeleteLog();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const wrapped = useFlag('tc-wrapped', hasWrapped((logs.data ?? []).map((l) => localDay(l.created_at)))).on;

  useEffect(() => importRequests.subscribe(() => void quick.fromClipboard()), [quick]);
  // Warm the newest games' details so opening one shows content on the first frame. Not on
  // Android, where it competed with the first list render (rows still prefetch on press-in).
  useEffect(() => {
    if (Platform.OS === 'android') return;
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
  if (logs.isPending || logs.isError || !logs.data || logs.data.length === 0) {
    list = (
      <Screen edges={edges} refreshing={logs.isRefetching} onRefresh={() => logs.refetch()}>
        {notices}
        {logs.isPending ? (
          <LoadingState />
        ) : logs.isError ? (
          <ErrorState message={logs.error?.message ?? t('mobile.logs.loadError', 'Could not load battle logs.')} onRetry={() => logs.refetch()} />
        ) : (
          <>
            <EmptyState name="clipboard-paste" title={t('mobile.logs.empty', 'No battle logs yet')} message={t('mobile.logs.emptyMessage', 'Copy a game log from Pokémon TCG Live, then tap + to import it.')} />
            <AccountHint />
          </>
        )}
      </Screen>
    );
  } else {
    list = (
      <NativeList<LogListItem>
        edges={edges}
        separators
        header={
          quick.saved || quick.error || wrapped ? (
            <>
              {notices}
              {wrapped ? <WrappedBanner deck={logs.data[0].archetype} /> : null}
            </>
          ) : undefined
        }
        sections={groupByDay(logs.data, (l) => l.created_at).map((g) => ({ key: g.title, title: g.title, trailing: g.data.length === 1 ? t('mobile.logs.oneGame', '1 game') : t('mobile.logs.games', '{count} games', { count: g.data.length }), data: g.data }))}
        keyOf={(l) => l.id}
        labelOf={logA11yLabel}
        resultOf={(l) => l.result}
        renderRow={(l) => <LogRowBody log={l} compact={split} />}
        selectedId={split ? current : null}
        onPressIn={(l) => void prefetch.log(l.id)}
        onPress={(l) => (split ? setSelectedId(l.id) : router.push({ pathname: '/logs/[id]', params: { id: l.id } }))}
        onEdit={(l) => openLogDecks(l.id)}
        editLabel={t('mobile.logs.editDecks', 'Edit decks')}
        onDelete={(l) => del.mutate(l.id)}
        deleteTitle={() => t('mobile.logs.deleteTitle', 'Delete this battle log?')}
        deleteMessage={(l) => t('mobile.logs.deleteMessage', '{title} will be removed from Training Court on every device.', { title: logTitle(l.opp_archetype) })}
        refreshing={logs.isRefetching}
        onRefresh={() => logs.refetch()}
        onEndReached={logs.hasNextPage ? logs.fetchNextPage : undefined}
        loadingMore={logs.isFetchingNextPage}
      />
    );
  }

  if (!split) return list;
  // iPhone Duo in landscape: list | detail columns, like NavigationSplitView.
  return (
    <View style={styles.split}>
      <View style={[styles.sidebar, { width: Math.round(width * 0.42), borderRightColor: colors.border }]}>{list}</View>
      <SafeAreaView edges={['top', 'bottom', 'right']} style={styles.detail}>
        <View style={styles.detailContent}>{current ? <LogDetailContent key={current} id={current} inlineMatchup /> : null}</View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  sidebar: { borderRightWidth: hairline },
  detail: { flex: 1 },
  detailContent: { flex: 1, paddingHorizontal: layout.gutter, paddingTop: space.sm, paddingBottom: space.xs },
});
