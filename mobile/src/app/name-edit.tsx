import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useName, useSaveName } from '@/data/queries';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { t } from '@/i18n';
import { haptics, LoadingState, space, Text, TextField } from '@/ui';

/** Same limit as the player_names table. */
const NAME_MAX = 60;

/** Profile > Name. Optional; TC Wrapped uses the first name. */
export default function NameEditScreen() {
  const name = useName();
  const save = useSaveName();
  const saved = name.data ?? '';
  // undefined = untouched: show what's saved.
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const value = (draft ?? saved).trim();
  const disabled = value === saved || name.isPending || save.isPending;

  const submit = async () => {
    if (disabled) return;
    try {
      await save.mutateAsync(value);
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
          title={t('mobile.profile.name', 'Name')}
          cancelLabel={t('common.cancel', 'Cancel')}
          onCancel={() => router.back()}
          actionLabel={save.isPending ? t('battleLogs.notes.saving', 'Saving...') : t('battleLogs.notes.save', 'Save')}
          actionDisabled={disabled}
          onAction={submit}
        />
      }>
      {name.isPending ? (
        <LoadingState />
      ) : (
        <>
          <TextField
            testID="name-field"
            accessibilityLabel={t('mobile.profile.name', 'Name')}
            placeholder={t('mobile.profile.name', 'Name')}
            value={draft ?? saved}
            onChangeText={setDraft}
            onSubmitEditing={submit}
            autoFocus
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            autoCorrect={false}
            returnKeyType="done"
            maxLength={NAME_MAX}
          />
          <Text variant="footnote" tone="secondary">
            {t('mobile.profile.nameHint', 'Optional and private. Your first name appears on your Wrapped and on any pictures of it you share.')}
          </Text>
          {save.isError ? (
            <Text variant="footnote" tone="loss">
              {t('mobile.profile.nameError', 'Could not save your name. Please try again.')}
            </Text>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: space.sm } });
