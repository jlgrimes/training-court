import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { hairline, haptics, hitSlop, size, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

/**
 * Side insets for a sheet that stays below full height. Upright, only the folded iPhone Duo has one,
 * for the camera and clock above the sheet: insetting for them would leave an empty strip down the right.
 */
export function useSheetEdges(): ('left' | 'right')[] {
  const { width, height } = useWindowDimensions();
  return width > height ? ['left', 'right'] : [];
}

/** Title bar for formSheet screens (native sheets don't get a stack header). */
export function SheetHeader({ title, onCancel, cancelLabel = t('common.cancel', 'Cancel'), actionLabel, onAction, actionDisabled, edges = ['left', 'right'] }: { title: string; onCancel: () => void; cancelLabel?: string; actionLabel?: string; onAction?: () => void; actionDisabled?: boolean; /** Horizontal safe-area edges to inset. */ edges?: ('left' | 'right')[] }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={edges} style={[styles.bar, { borderBottomColor: colors.border }]}>
      <Pressable accessibilityRole="button" hitSlop={hitSlop.md} onPress={onCancel} style={styles.side}>
        <Text variant="body" numberOfLines={1} style={{ color: colors.accent }}>
          {cancelLabel}
        </Text>
      </Pressable>
      <Text variant="headline" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>
        {actionLabel ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={hitSlop.md}
            disabled={actionDisabled}
            onPress={() => {
              haptics.tap();
              onAction?.();
            }}>
            <Text variant="body" weight="semibold" numberOfLines={1} style={{ color: actionDisabled ? colors.textSecondary : colors.accent }}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md, borderBottomWidth: hairline },
  // Longer in some languages ("Abbrechen", "Speichern"), so it can grow.
  side: { minWidth: size.sheetActionWidth },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
});
