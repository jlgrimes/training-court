import { parseStoredBattleLog, type BattleLog } from '@training-court/core';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLog, useUserData } from '@/data/queries';
import { turnOrderLabel } from '@/features/logs/log-card';
import { MatchupCard } from '@/features/logs/matchup-card';
import { TurnTimeline } from '@/features/logs/turn-timeline';
import { Screen } from '@/features/screen';
import { dayLabel, timeLabel } from '@/lib/dates';
import { archetypeLabel, Card, EmptyState, ErrorState, LoadingState, SectionHeader, space, Text } from '@/ui';

export default function LogDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const log = useLog(id);
  const user = useUserData();

  const parsed = useMemo((): { log: BattleLog } | { error: string } | null => {
    if (!log.data) return null;
    try {
      return { log: parseStoredBattleLog(log.data, user.data?.live_screen_name ?? null) };
    } catch (e) {
      return { error: String(e instanceof Error ? e.message : e) };
    }
  }, [log.data, user.data?.live_screen_name]);

  let body;
  if (log.isPending) body = <LoadingState />;
  else if (log.isError) body = <ErrorState message={log.error.message} onRetry={() => log.refetch()} />;
  else if (!log.data) body = <EmptyState sf="questionmark.folder" md="folder_off" title="Log not found" />;
  else if (!parsed || 'error' in parsed) body = <ErrorState message={parsed && 'error' in parsed ? parsed.error : 'Could not read this log.'} />;
  else {
    const row = log.data;
    const turns = Math.max(0, parsed.log.sections.length - 1);
    const meta = [turnOrderLabel(row.turn_order), row.format, turns ? turns + ' turns' : null, `${dayLabel(row.created_at)} at ${timeLabel(row.created_at)}`].filter(Boolean);
    body = (
      <>
        <MatchupCard log={parsed.log} myDeck={row.archetype} oppDeck={row.opp_archetype} />
        <Text variant="footnote" tone="secondary" align="center" style={styles.meta}>
          {meta.join(' · ')}
        </Text>
        {row.notes ? (
          <Card style={styles.notes}>
            <Text variant="overline" tone="secondary">
              Notes
            </Text>
            <Text variant="body">{row.notes}</Text>
          </Card>
        ) : null}
        <SectionHeader title="Turn by turn" />
        <TurnTimeline turns={parsed.log.sections} me={parsed.log.players[0].name} />
      </>
    );
  }

  const title = log.data ? `vs ${archetypeLabel(log.data.opp_archetype)}` : '';
  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen>
        <View style={styles.gap}>{body}</View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  meta: { paddingHorizontal: space.lg, paddingVertical: space.xs },
  notes: { gap: space.xs },
});
