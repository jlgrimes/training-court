import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { space, useTheme } from '@/ui';

/** Scrolling page that sits under the (Liquid Glass) large-title header and caps width on desktop. */
export function Screen({
  children,
  refreshing,
  onRefresh,
  contentStyle,
  sheetHeader,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * formSheet title bar. Native sheets size their scroll view to the whole sheet, so the bar
   * lives inside the scroll view as a sticky first row instead of above it.
   */
  sheetHeader?: ReactNode;
}) {
  const { colors } = useTheme();
  const sheet = !!sheetHeader;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior={sheet ? 'never' : 'automatic'}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={sheet ? [0] : undefined}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
      contentContainerStyle={sheet ? styles.sheetContainer : styles.container}>
      {sheet ? <View style={{ backgroundColor: colors.background }}>{sheetHeader}</View> : null}
      <View style={[styles.inner, sheet && styles.sheetInner, contentStyle]}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: space.lg, paddingBottom: 120, paddingTop: space.sm },
  sheetContainer: { paddingBottom: 60 },
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: space.sm },
  sheetInner: { paddingHorizontal: space.lg, paddingTop: space.md },
});
