import { getMainSelectableAvatars, TRAINER_AVATARS } from '@training-court/core';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { useSaveAvatar, useUserData } from '@/data/queries';
import { Screen } from '@/features/screen';
import { SheetHeader, useSheetEdges } from '@/features/sheet-header';
import { t } from '@/i18n';
import { avatarFile, avatarUrl } from '@/lib/avatar';
import { haptics, PixelSprite, radius, size, space, Text, useTheme } from '@/ui';

const COLUMNS = 4;

/** Profile > avatar. Tapping a trainer saves it and closes, like the website's menu. */
export default function AvatarPickerScreen() {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const edges = useSheetEdges();
  const user = useUserData();
  const save = useSaveAvatar();

  const current = user.data?.avatar ? avatarFile(user.data.avatar) : null;
  const selected = save.isPending ? save.variables : current;
  const choices = getMainSelectableAvatars(TRAINER_AVATARS, userId ?? '');
  // An avatar that isn't offered to everyone still shows for the player who has it.
  if (current && !choices.includes(current)) choices.unshift(current);
  const rows = Array.from({ length: Math.ceil(choices.length / COLUMNS) }, (_, i) => choices.slice(i * COLUMNS, (i + 1) * COLUMNS));

  const pick = async (file: string) => {
    if (save.isPending) return;
    haptics.tap();
    if (file === current) return router.back();
    try {
      await save.mutateAsync(file);
      haptics.success();
      router.back();
    } catch {
      haptics.error();
    }
  };

  return (
    <Screen edges={edges} contentStyle={styles.content} sheetHeader={<SheetHeader edges={edges} title={t('preferences.account.avatar', 'Avatar')} onCancel={() => router.back()} />}>
      {save.isError ? (
        <Text variant="footnote" tone="loss">
          {t('preferences.avatar.saveError', 'Could not save avatar')}. {t('common.pleaseTryAgain', 'Please try again.')}
        </Text>
      ) : null}
      {rows.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((file) => {
            const on = file === selected;
            return (
              <Pressable
                key={file}
                accessibilityRole="button"
                accessibilityLabel={file.replace(/\.png$/i, '').replace(/-/g, ' ')}
                accessibilityState={{ selected: on, disabled: save.isPending }}
                disabled={save.isPending}
                onPress={() => void pick(file)}
                style={[styles.cell, { backgroundColor: on ? colors.accentSoft : colors.surface, borderColor: on ? colors.accent : 'transparent' }]}>
                <PixelSprite uri={avatarUrl(file)} size={size.sprite.lg} />
              </Pressable>
            );
          })}
          {Array.from({ length: COLUMNS - row.length }, (_, i) => (
            <View key={i} style={styles.cell} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1, aspectRatio: 1, borderRadius: radius.md, borderWidth: size.borderSelected, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
});
