import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { Icon, PressableCard, size, space, Text, useTheme } from '@/ui';

export type NotesTarget = { kind: 'log' | 'tournament'; id: string };

export const openNotes = ({ kind, id }: NotesTarget) => router.push({ pathname: '/notes-edit', params: { kind, id } });

/**
 * The website's Notes button (battle log page) / notepad dialog (tournament page): the saved notes,
 * or "Add a note" when there are none. Opens the notes sheet.
 */
export function NotesCard({ notes, target }: { notes: string | null | undefined; target: NotesTarget }) {
  const { colors } = useTheme();
  const text = (notes ?? '').trim();
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={t('battleLogs.notes.open', 'Open notes') + (text ? ': ' + text : '')}
      onPress={() => openNotes(target)}
      style={styles.card}>
      <View style={styles.flex}>
        <Text variant="overline" tone="secondary">
          {t('battleLogs.notes.title', 'Notes')}
        </Text>
        <Text variant="body" tone={text ? 'primary' : 'secondary'} numberOfLines={text ? 6 : 1}>
          {text || t('battleLogs.notes.add', 'Add a note')}
        </Text>
      </View>
      <Icon sf="square.and.pencil" md="edit_note" size={size.icon.md} color={colors.accent} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  flex: { flex: 1, gap: space.xxs },
});
