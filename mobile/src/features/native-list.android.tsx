import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { confirmDelete, showRowActions } from '@/features/row-actions';
import { hairline, layout, normalizeResult, radius, SectionHeader, size, space, useTheme } from '@/ui';

import type { NativeListProps, NativeListSection } from './native-list.types';
import { t } from '@/i18n';

export type { NativeListProps, NativeListSection } from './native-list.types';

/**
 * Android: a virtualized RN SectionList styled like the iOS SwiftUI inset-grouped list.
 * - Result rows (battle logs, rounds; `separators`): the rows of a section sit connected inside one
 *   inset rounded group (rounded outer corners on the first and last row, result fills, a 1 px
 *   separator under every row but the last) instead of separate spaced cards, with the iOS row padding.
 * - `cardRows` (tournaments): like iOS, each row is its own outlined card (hairline border, radius.lg,
 *   surface fill, 16 pt padding) with CARD_INSETS 4 pt above and below, so 8 pt between cards; no separators.
 * Tap opens a row; long press opens a Material dialog with Edit / Delete (Delete
 * confirms first). TalkBack gets the same Edit / Delete as custom accessibility actions.
 * Web keeps src/features/native-list.tsx.
 */
export function NativeList<T>(p: NativeListProps<T>) {
  const { colors, dark } = useTheme();
  const firstKey = p.sections[0]?.key;
  const ripple = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
  // Opaque equivalents of the old translucent separator colours blended over the list background
  // (black 22% on white, white 28% on #020817). The separator now sits on the row fill (its wrapper
  // carries it to cover a rounding gap), so a translucent colour would pick up the row's tint.
  const divider = dark ? 'rgb(73,77,88)' : 'rgb(199,199,199)';
  // Android rounds a hairline down to 0 px at some row offsets, which dropped separators on some rows.

  const fill = (item: T, selected: boolean) => {
    if (selected) return colors.accentSoft;
    const r = normalizeResult(p.resultOf?.(item));
    return r === 'W' ? colors.rowWin : r === 'L' ? colors.rowLoss : r === 'T' ? colors.rowTie : colors.surface;
  };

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
        removeClippedSubviews
        refreshControl={p.onRefresh ? <RefreshControl refreshing={!!p.refreshing} onRefresh={() => void p.onRefresh?.()} /> : undefined}
        onEndReached={p.onEndReached ? () => p.onEndReached?.() : undefined}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={p.header ? <View style={styles.block}>{p.header}</View> : undefined}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <View style={p.header || section.key !== firstKey ? styles.sectionGap : undefined}>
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
          const first = index === 0;
          const last = index === section.data.length - 1;
          const cards = !!p.cardRows;
          const showSep = !cards && !p.selfStyledRows && !last && !!p.separators;
          return (
            // The wrapper carries the row's fill: Android can round a fractional row height so a 1 px
            // gap of the list background shows between the row and its separator (a near-white line).
            <View style={cards || p.selfStyledRows ? undefined : { backgroundColor: fill(item, selected) }}>
            <Pressable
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
              android_ripple={{ color: ripple }}
              style={
                p.selfStyledRows
                  ? undefined
                  : cards
                  ? [
                      styles.card,
                      {
                        backgroundColor: selected ? colors.accentSoft : colors.surface,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]
                  : [styles.row, { backgroundColor: fill(item, selected) }, first && styles.first, last && styles.last]
              }>
              {p.renderRow(item)}
            </Pressable>
            {/* In normal flow below the row (not absolutely positioned at its bottom edge), so the line
                is never lost to pixel rounding or covered by the next row. */}
            {showSep ? (
              <View pointerEvents="none" style={[styles.divider, { height: 1, backgroundColor: divider }]} />
            ) : null}
            </View>
          );
        }}
        ListFooterComponent={
          p.loadingMore || p.footer ? (
            <View style={[styles.block, styles.sectionGap]}>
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
  // Inset-grouped side margin on iOS is 16pt, the same as the gutter.
  content: { width: '100%', maxWidth: size.contentMaxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: layout.tabBarClearance, paddingTop: space.sm },
  block: { gap: layout.rowGap },
  sectionGap: { marginTop: layout.rowGap },
  row: { paddingVertical: space.xs, paddingHorizontal: layout.cardPadding, overflow: 'hidden' },
  // iOS cardRows: styles.card with CARD_INSETS top/bottom 4.
  card: {
    padding: layout.cardPadding,
    borderRadius: radius.lg,
    borderWidth: hairline,
    overflow: 'hidden',
    marginVertical: 4,
  },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  divider: { width: '100%' },
  more: { paddingVertical: space.md },
});
