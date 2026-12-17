import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, StyleSheet, View } from 'react-native';

import { HEADER_SPRITE, logMeta, useParsedLog } from '@/features/logs/log-header';
import { MatchupBar } from '@/features/logs/matchup-card';
import { MoreMenuButton } from '@/features/logs/more-menu-button';
import { ReplayViewer } from '@/features/replay/replay-viewer';
import { t } from '@/i18n';
import { EmptyState, ErrorState, LoadingState, radius, size, space, Text } from '@/ui';

export const openLogDecks = (id: string) => router.push({ pathname: '/log-decks', params: { id } });
export const openLogNotes = (id: string) => router.push({ pathname: '/notes-edit', params: { kind: 'log', id } });

/** The log's more menu (three dots): Edit decks, and Notes in a sheet. */
export function showLogMenu(id: string) {
  const editDecks = t('mobile.logs.editDecks', 'Edit decks');
  const notes = t('battleLogs.notes.title', 'Notes');
  const cancel = t('common.cancel', 'Cancel');
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ options: [editDecks, notes, cancel], cancelButtonIndex: 2 }, (i) => {
      if (i === 0) openLogDecks(id);
      else if (i === 1) openLogNotes(id);
    });
    return;
  }
  Alert.alert(t('mobile.logs.more', 'More options'), undefined, [
    { text: cancel, style: 'cancel' },
    { text: editDecks, onPress: () => openLogDecks(id) },
    { text: notes, onPress: () => openLogNotes(id) },
  ], { cancelable: true });
}

export function LogDetailContent({ id, inlineMatchup }: { id: string; inlineMatchup?: boolean }) {
  const { log, parsed } = useParsedLog(id);
  const [height, setHeight] = useState(0);

  if (log.isPending) return <LoadingState />;
  if (log.isError) return <ErrorState message={log.error.message} onRetry={() => log.refetch()} />;
  if (!log.data) return <EmptyState sf="questionmark.folder" md="folder_off" title={t('mobile.logs.notFound', 'Log not found')} />;
  if (!parsed || 'error' in parsed) return <ErrorState message={parsed && 'error' in parsed ? parsed.error : t('mobile.logs.readError', 'Could not read this log.')} />;
  const row = log.data;
  return (
    <View style={styles.page}>
      {inlineMatchup ? (
        <>
          <MatchupBar log={parsed.log} myDeck={row.archetype} oppDeck={row.opp_archetype} />
          <View style={styles.metaRow}>
            <Text variant="footnote" tone="secondary" numberOfLines={2} style={styles.flex}>
              {logMeta(row, parsed.log)}
            </Text>
            <MoreMenuButton
              id={row.id}
              actions={[
                { label: t('mobile.logs.editDecks', 'Edit decks'), sf: 'pencil', onPress: () => openLogDecks(row.id) },
                { label: t('battleLogs.notes.title', 'Notes'), sf: 'note.text', onPress: () => openLogNotes(row.id) },
              ]}
            />
          </View>
        </>
      ) : (
        // Under the native navigation bar (system back button, more menu on the right): the matchup, deck sprites and the result only.
        <View style={styles.topRow}>
          <MatchupBar log={parsed.log} myDeck={row.archetype} oppDeck={row.opp_archetype} spriteSize={HEADER_SPRITE} />
        </View>
      )}
      <View testID="log-detail-body" style={styles.flex} onLayout={(e) => setHeight(Math.floor(e.nativeEvent.layout.height))}>
        {height > 0 ? <ReplayViewer log={parsed.log} perspective={parsed.log.players[0].name} height={height} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: space.sm },
  flex: { flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  topRow: { justifyContent: 'center', height: size.control.md },
  more: { width: size.control.sm, height: size.control.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
