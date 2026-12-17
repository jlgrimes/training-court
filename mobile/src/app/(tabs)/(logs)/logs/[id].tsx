import { HeaderHeightContext } from 'expo-router/build/react-navigation/elements/Header/HeaderHeightContext';
import { useLocalSearchParams } from 'expo-router';
import { useContext } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogDetailContent } from '@/features/logs/log-detail';
import { layout, space, useTheme } from '@/ui';

/**
 * Fixed page (no scroll view): it sits under the native navigation bar, the same bar the tournament
 * detail uses (system back button, the more menu on the right), and above the tab bar; only the log
 * feed inside it scrolls. On iOS the bar is transparent, so the page starts below the bar's height.
 */
export default function LogDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const headerHeight = useContext(HeaderHeightContext);
  const insets = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  // Transparent iOS bar: its height already includes the status bar. Elsewhere the opaque bar is above the page.
  const top = ios ? (headerHeight ?? insets.top) : 0;
  return (
    <SafeAreaView edges={ios ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']} style={[styles.page, { backgroundColor: colors.background, paddingTop: top + space.xs }]}>
      <LogDetailContent id={id} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: layout.gutter, paddingBottom: space.xs },
});
