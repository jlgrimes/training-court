import { parseStoredBattleLog, type BattleLog } from '@training-court/core';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLog, useUserData } from '@/data/queries';
import { turnOrderLabel } from '@/features/logs/log-card';
import { MatchupCard } from '@/features/logs/matchup-card';
import { TurnTimeline } from '@/features/logs/turn-timeline';
import { NotesCard } from '@/features/notes/notes-card';
import { ReplayViewer } from '@/features/replay/replay-viewer';
import { t } from '@/i18n';
import { dayLabel, timeLabel } from '@/lib/dates';
import { Button, EmptyState, ErrorState, LoadingState, NativeSegmented, space, Text } from '@/ui';

type View_ = 'replay' | 'log';

export const openLogDecks = (id: string) => router.push({ pathname: '/log-decks', params: { id } });

/** Log detail body, shared by the pushed screen and the split view's detail pane. */
export function LogDetailContent({ id }: { id: string }) {
  const log = useLog(id);
  const user = useUserData();
  // Same tabs as the website's log page; Replay (Beta) first.
  const [view, setView] = useState<View_>('replay');

  const parsed = useMemo((): { log: BattleLog } | { error: string } | null => {
    if (!log.data) return null;
    try {
      return { log: parseStoredBattleLog(log.data, user.data?.live_screen_name ?? null) };
    } catch (e) {
      return { error: String(e instanceof Error ? e.message : e) };
    }
  }, [log.data, user.data?.live_screen_name]);

  if (log.isPending) return <LoadingState />;
  if (log.isError) return <ErrorState message={log.error.message} onRetry={() => log.refetch()} />;
  if (!log.data) return <EmptyState sf="questionmark.folder" md="folder_off" title={t('mobile.logs.notFound', 'Log not found')} />;
  if (!parsed || 'error' in parsed) return <ErrorState message={parsed && 'error' in parsed ? parsed.error : t('mobile.logs.readError', 'Could not read this log.')} />;
  const row = log.data;
  const turns = Math.max(0, parsed.log.sections.length - 1);
  const meta = [turnOrderLabel(row.turn_order), row.format, turns ? turns + ' turns' : null, `${dayLabel(row.created_at)} at ${timeLabel(row.created_at)}`].filter(Boolean);
  return (
    <View style={styles.gap}>
      <MatchupCard log={parsed.log} myDeck={row.archetype} oppDeck={row.opp_archetype} />
      <Text variant="footnote" tone="secondary" align="center" style={styles.meta}>
        {meta.join(' · ')}
      </Text>
      <Button title={t('mobile.logs.editDecks', 'Edit decks')} variant="glass" onPress={() => openLogDecks(row.id)} />
      <NotesCard notes={row.notes} target={{ kind: 'log', id: row.id }} />
      <View style={styles.tabs}>
        <NativeSegmented<View_>
          options={[
            { value: 'replay', label: t('battleLogs.replay.title', 'Replay (Beta)') },
            { value: 'log', label: t('battleLogs.replay.logView', 'Log') },
          ]}
          value={view}
          onChange={setView}
        />
      </View>
      {view === 'replay' ? <ReplayViewer log={parsed.log} perspective={parsed.log.players[0].name} /> : <TurnTimeline turns={parsed.log.sections} me={parsed.log.players[0].name} />}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  meta: { paddingHorizontal: space.lg, paddingVertical: space.xs },
  tabs: { paddingTop: space.md },
});
