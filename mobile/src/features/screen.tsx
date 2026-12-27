import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { layout, size, space, useTheme } from '@/ui';

/**
 * Height of the on-screen keyboard on Android (0 elsewhere). Android's edge-to-edge window doesn't
 * resize for the IME, so sheets add it as bottom padding to stay scrollable past the keyboard. iOS
 * handles this natively (automatic content insets / sheet detents).
 */
function useAndroidKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/**
 * Scrolling page that sits under the (Liquid Glass) large-title header and caps width on desktop.
 * Content is wrapped in a native SafeAreaView for the left/right edges, so devices with side
 * sensor strips, landscape notches or a side tab bar never draw content underneath them. Top and
 * bottom are handled by the navigation header / tab bar via contentInsetAdjustmentBehavior.
 */
export function Screen({
  children,
  refreshing,
  onRefresh,
  contentStyle,
  sheetHeader,
  edges = ['left', 'right'],
}: {
  /** Horizontal safe-area edges to inset (the split view's left pane only touches the left edge). */
  edges?: ('left' | 'right')[];
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * formSheet title bar, laid out above the scroll view.
   */
  sheetHeader?: ReactNode;
}) {
  const { colors } = useTheme();
  const sheet = !!sheetHeader;
  const keyboard = useAndroidKeyboardHeight();
  const scroll = (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior={sheet ? 'never' : 'automatic'}
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
      contentContainerStyle={[sheet ? styles.sheetContainer : styles.container, keyboard > 0 && { paddingBottom: keyboard + space.xl }]}>
      <SafeAreaView edges={edges} style={[styles.inner, sheet && styles.sheetInner, contentStyle]}>
        {children}
      </SafeAreaView>
    </ScrollView>
  );
  if (!sheet) return scroll;
  // react-native-screens formSheets expect [header, ScrollView] as the sheet's direct children,
  // with the header marked non-collapsable, so the scroll view is laid out below the header.
  return (
    <>
      <View collapsable={false} style={{ backgroundColor: colors.background }}>
        {sheetHeader}
      </View>
      {scroll}
    </>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: layout.gutter, paddingBottom: layout.tabBarClearance, paddingTop: space.sm },
  sheetContainer: { paddingBottom: layout.sheetBottomClearance },
  inner: { width: '100%', maxWidth: size.contentMaxWidth, alignSelf: 'center', gap: layout.rowGap },
  sheetInner: { paddingHorizontal: layout.gutter, paddingTop: space.lg },
});
