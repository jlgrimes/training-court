import { StyleSheet, View } from 'react-native';

import { SwipeRow } from '@/features/row-actions';
import { Screen } from '@/features/screen';
import { hairline, PressableCard, SectionHeader, space, useTheme } from '@/ui';

import type { NativeListProps } from './native-list.types';

export type { NativeListProps, NativeListSection } from './native-list.types';

/** Android / web fallback: RN rows with gesture-handler swipe actions and a native Alert confirmation. */
export function NativeList<T>(p: NativeListProps<T>) {
  const { colors } = useTheme();
  return (
    <Screen edges={p.edges} refreshing={p.refreshing} onRefresh={p.onRefresh ? () => void p.onRefresh?.() : undefined}>
      {p.header}
      {p.sections.map((s) => [
        s.title ? <SectionHeader key={'h-' + s.key} title={s.title} trailing={s.trailing} /> : null,
        ...s.data.map((item, i) => {
          const selected = p.selectedId === p.keyOf(item);
          return (
            <View key={p.keyOf(item)}>
            {p.separators && i > 0 ? <View style={[styles.sep, { backgroundColor: colors.border }]} /> : null}
            <SwipeRow key={p.keyOf(item)} onEdit={p.onEdit ? () => p.onEdit?.(item) : undefined} onDelete={p.onDelete ? () => p.onDelete?.(item) : undefined} deleteTitle={p.deleteTitle(item)} deleteMessage={p.deleteMessage(item)}>
              <PressableCard
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={p.labelOf(item)}
                onPressIn={() => p.onPressIn?.(item)}
                onPress={() => p.onPress(item)}
                result={p.resultOf?.(item)}
                style={[styles.card, selected && { borderColor: colors.accent, borderWidth: 2 }]}>
                {p.renderRow(item)}
              </PressableCard>
            </SwipeRow>
            </View>
          );
        }),
      ])}
      {p.footer}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { paddingVertical: space.sm }, sep: { height: hairline, marginVertical: space.xs } });
