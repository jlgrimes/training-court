import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { radius, size, space, useTheme } from './theme';

const MARK = require('../../assets/brand/mark.png');

/** The court mark (same glyph as the app icon) in a brand tile. */
export function BrandMark({ large }: { large?: boolean }) {
  const { colors } = useTheme();
  const box = large ? size.iconTile : size.icon.hero;
  return (
    <View style={[styles.tile, { width: box, height: box, borderRadius: large ? radius.lg : radius.sm, backgroundColor: colors.accent }]}>
      <Image source={MARK} tintColor={colors.onAccent} style={{ width: box, height: box }} contentFit="contain" />
    </View>
  );
}

/** "Training Court" wordmark: mark + SF Pro Rounded heavy. 'hero' stacks it for sign-in/onboarding. */
export function Wordmark({ hero }: { hero?: boolean }) {
  if (hero) {
    return (
      <View style={styles.stack} accessibilityRole="header" accessibilityLabel="Training Court">
        <BrandMark large />
        <Text variant="display" rounded weight="heavy" align="center">
          Training Court
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.inline} accessibilityLabel="Training Court">
      <BrandMark />
      <Text variant="headline" rounded weight="heavy">
        Training Court
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stack: { alignItems: 'center', gap: space.lg },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
