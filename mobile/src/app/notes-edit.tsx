import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useLog, useTournament, useUpdateLogNotes, useUpdateTournamentNotes } from '@/data/queries';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { t } from '@/i18n';
import { fonts, haptics, LoadingState, size, space, Text, TextField, typeScale } from '@/ui';

/** Website Notes dialog: battle log notes are capped at 500 characters. */
export const LOG_NOTES_MAX = 500;

/** Notes editor sheet for a battle log (logs.notes) or a tournament (tournaments.notes). */
export default function NotesEditScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: 'log' | 'tournament'; id: string }>();
  const isLog = kind !== 'tournament';
  const log = useLog(isLog ? id : '');
  const tournament = useTournament(isLog ? '' : id, 'ptcg');
  const saveLog = useUpdateLogNotes();
  const saveTournament = useUpdateTournamentNotes('ptcg', id);
  const save = isLog ? saveLog : saveTournament;
  const saved = (isLog ? log.data?.notes : tournament.data?.tournament.notes) ?? '';
  const loading = isLog ? log.isPending : tournament.isPending;
  // undefined = untouched: show what's saved.
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const value = draft ?? saved;
  const changed = draft !== undefined && draft !== saved;

  const submit = async () => {
    if (!changed) return;
    try {
      if (isLog) await saveLog.mutateAsync({ id, notes: value });
      else await saveTournament.mutateAsync(value);
      haptics.success();
      router.back();
    } catch {
      haptics.error();
    }
  };

  return (
    <Screen
      contentStyle={styles.content}
      sheetHeader={
        <SheetHeader
          title={t('battleLogs.notes.title', 'Notes')}
          cancelLabel={t('common.cancel', 'Cancel')}
          onCancel={() => router.back()}
          actionLabel={save.isPending ? t('battleLogs.notes.saving', 'Saving...') : t('battleLogs.notes.save', 'Save')}
          actionDisabled={!changed || save.isPending}
          onAction={submit}
        />
      }>
      {loading ? (
        <LoadingState />
      ) : (
        <>
          <TextField
            accessibilityLabel={t('battleLogs.notes.title', 'Notes')}
            placeholder={isLog ? t('battleLogs.notes.add', 'Add a note') : t('mobile.notes.tournamentPlaceholder', 'Start typing…')}
            value={value}
            onChangeText={setDraft}
            multiline
            autoFocus={!saved}
            maxLength={isLog ? LOG_NOTES_MAX : undefined}
            textAlignVertical="top"
            style={styles.editor}
          />
          {isLog ? (
            <Text variant="caption" tone="tertiary" align="right">
              {value.length + ' / ' + LOG_NOTES_MAX}
            </Text>
          ) : null}
          {save.isError ? (
            <Text variant="footnote" tone="loss">
              {t('battleLogs.notes.saveError', 'Could not save notes. Please try again.')}
            </Text>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.sm },
  // Notes are prose, not a pasted log: use the body font (Geist) rather than the multiline mono default.
  editor: { minHeight: size.editorMinHeight * 1.5, fontFamily: fonts.sans, fontSize: typeScale.body.fontSize, lineHeight: typeScale.body.lineHeight },
});
