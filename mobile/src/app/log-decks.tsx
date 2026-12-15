import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLog, useUpdateLogDecks } from '@/data/queries';
import { openDeckPicker } from '@/features/deck-picker/store';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { t } from '@/i18n';
import { archetypeLabel, DeckSprites, haptics, Icon, PressableCard, size, space, Text, useTheme } from '@/ui';

/** Edit both deck archetypes on an imported battle log (same fields as the website's log edit dialog). */
export default function LogDecksScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const log = useLog(id);
  const save = useUpdateLogDecks();
  // undefined = not edited yet: show the saved value.
  const [mineEdit, setMine] = useState<string | null | undefined>(undefined);
  const [oppEdit, setOpp] = useState<string | null | undefined>(undefined);
  const mine = mineEdit === undefined ? (log.data?.archetype ?? null) : mineEdit;
  const opp = oppEdit === undefined ? (log.data?.opp_archetype ?? null) : oppEdit;

  const changed = !!log.data && (log.data.archetype !== mine || log.data.opp_archetype !== opp);
  const submit = async () => {
    if (!changed) return;
    try {
      await save.mutateAsync({ id, archetype: mine, oppArchetype: opp });
      haptics.success();
      router.back();
    } catch {
      haptics.error();
    }
  };

  const field = (label: string, value: string | null, set: (v: string | null) => void) => (
    <PressableCard accessibilityRole="button" accessibilityLabel={label + ': ' + archetypeLabel(value)} onPress={() => openDeckPicker(value ?? '', label, (v) => set(v || null))} style={styles.deck}>
      {value ? <DeckSprites archetype={value} size={size.sprite.md} /> : <Icon sf="plus.circle.fill" md="add_circle" size={size.icon.xl} color={colors.accent} />}
      <View style={styles.flex}>
        <Text variant="overline" tone="secondary">
          {label}
        </Text>
        <Text variant="headline" numberOfLines={1}>
          {value ? archetypeLabel(value) : t('mobile.deck.pick', 'Pick a deck')}
        </Text>
      </View>
      <Icon sf="chevron.right" md="chevron_right" size={size.icon.sm} color={colors.textTertiary} />
    </PressableCard>
  );

  return (
    <Screen contentStyle={styles.content} sheetHeader={<SheetHeader title={t('mobile.logs.editDecks', 'Edit decks')} onCancel={() => router.back()} actionLabel={save.isPending ? t('mobile.common.saving', 'Saving…') : t('battleLogs.notes.save', 'Save')} actionDisabled={!changed || save.isPending} onAction={submit} />}>
      {field(t('battleLogs.input.yourDeck', 'Your deck'), mine, setMine)}
      {field(t('battleLogs.input.opponentsDeck', "Opponent's deck"), opp, setOpp)}
      {save.isError ? (
        <Text variant="footnote" tone="loss">
          {save.error.message}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md },
  deck: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  flex: { flex: 1, gap: space.xxs },
});
