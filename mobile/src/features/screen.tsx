import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { space, useTheme } from '@/ui';

/** Scrolling page that sits under the (Liquid Glass) large-title header and caps width on desktop. */
export function Screen({
  children,
  refreshing,
  onRefresh,
  contentStyle,
  sheet,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** Inside a formSheet under a SheetHeader: no automatic inset (it would slide content under the header). */
  sheet?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior={sheet ? 'never' : 'automatic'}
      keyboardDismissMode="interactive"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
      contentContainerStyle={styles.container}>
      <View style={[styles.inner, contentStyle]}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: space.lg, paddingBottom: 120, paddingTop: space.sm },
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: space.sm },
});
