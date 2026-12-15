import { ActivityIndicator, Platform, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { confirmDelete, showRowActions } from '@/features/row-actions';
import { hairline, layout, PressableCard, SectionHeader, size, space, useTheme } from '@/ui';

import type { NativeListProps, NativeListSection } from './native-list.types';
import { t } from '@/i18n';

export type { NativeListProps, NativeListSection } from './native-list.types';

/**
 * Android / web fallback: a virtualized RN SectionList (only rows near the viewport are mounted).
 * Tap opens a row; long press opens a Material dialog with Edit / Delete (Delete confirms first).
 * TalkBack gets the same Edit / Delete as custom accessibility actions.
 * Spacing, safe-area edges and the desktop max width match the Screen component it replaces.
 */
export function NativeList<T>(p: NativeListProps<T>) {
  const { colors } = useTheme();
  const firstKey = p.sections[0]?.key;
  const isFirstChild = (sectionKey: string, hasTitle: boolean, index: number) => !p.header && sectionKey === firstKey && !hasTitle && index === 0;
  return (
    <SafeAreaView edges={p.edges ?? ['left', 'right']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <SectionList<T, NativeListSection<T>>
        style={[styles.flex, { backgroundColor: colors.background }]}
        sections={p.sections}
        keyExtractor={(item) => p.keyOf(item)}
        extraData={p.selectedId}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={p.onRefresh ? <RefreshControl refreshing={!!p.refreshing} onRefresh={() => void p.onRefresh?.()} /> : undefined}
        onEndReached={p.onEndReached ? () => p.onEndReached?.() : undefined}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={p.header ? <View style={styles.block}>{p.header}</View> : undefined}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <View style={p.header || section.key !== firstKey ? styles.gapBefore : undefined}>
              <SectionHeader title={section.title} trailing={section.trailing} />
            </View>
          ) : null
        }
        renderItem={({ item, index, section }) => {
          const selected = p.selectedId === p.keyOf(item);
          const onEdit = p.onEdit ? () => p.onEdit?.(item) : undefined;
          const onDelete = p.onDelete ? () => p.onDelete?.(item) : undefined;
          const hasActions = !!(onEdit || onDelete);
          const editLabel = p.editLabel ?? t('mobile.common.edit', 'Edit');
          return (
            <View style={isFirstChild(section.key, !!section.title, index) ? undefined : styles.gapBefore}>
              {p.separators && index > 0 ? <View style={[styles.sep, { backgroundColor: colors.border }]} /> : null}
              <PressableCard
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={p.labelOf(item)}
                accessibilityHint={hasActions ? t('mobile.list.longPressHint', 'Long press for more actions') : undefined}
                accessibilityActions={[...(onEdit ? [{ name: 'edit', label: editLabel }] : []), ...(onDelete ? [{ name: 'delete', label: t('mobile.common.delete', 'Delete') }] : [])]}
                onAccessibilityAction={(e) => {
                  if (e.nativeEvent.actionName === 'edit') onEdit?.();
                  if (e.nativeEvent.actionName === 'delete' && onDelete) confirmDelete(p.deleteTitle(item), p.deleteMessage(item), onDelete);
                }}
                onPressIn={() => p.onPressIn?.(item)}
                onPress={() => p.onPress(item)}
                onLongPress={hasActions ? () => showRowActions({ title: p.labelOf(item), editLabel, onEdit, onDelete, deleteTitle: p.deleteTitle(item), deleteMessage: p.deleteMessage(item) }) : undefined}
                result={p.resultOf?.(item)}
                style={[styles.card, selected && { borderColor: colors.accent, borderWidth: 2 }]}>
                {p.renderRow(item)}
              </PressableCard>
            </View>
          );
        }}
        ListFooterComponent={
          p.loadingMore || p.footer ? (
            <View style={[styles.block, styles.gapBefore]}>
              {p.loadingMore ? <ActivityIndicator accessibilityLabel={t('mobile.list.loadingMore', 'Loading more')} color={colors.accent} style={styles.more} /> : null}
              {p.footer}
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { width: '100%', maxWidth: size.contentMaxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: layout.tabBarClearance, paddingTop: space.sm },
  block: { gap: layout.rowGap },
  gapBefore: { marginTop: layout.rowGap },
  card: { paddingVertical: space.sm },
  sep: { height: hairline, marginVertical: space.xs },
  more: { paddingVertical: space.md },
});
