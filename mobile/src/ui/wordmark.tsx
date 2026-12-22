import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { size, useTheme } from './theme';

/** The original Training Court logo, the same file the website uses (public/logo.png): "TRAINING [court] COURT". */
const LOGO = require('../../assets/brand/logo.png');
const LOGO_ASPECT = 3156 / 660;

/**
 * Original Training Court wordmark. The artwork is black on transparent, so it is inverted in dark
 * mode, exactly like the website sidebar (className="dark:invert").
 */
export function Wordmark({ hero, color }: { hero?: boolean; /** Tint on a colored background, in place of the theme's black or white. */ color?: string }) {
  const { dark } = useTheme();
  const width = hero ? size.logoWidthHero : size.logoWidth;
  return (
    <View style={hero ? styles.hero : undefined} accessibilityRole="header" accessibilityLabel="Training Court">
      <Image source={LOGO} contentFit="contain" tintColor={color ?? (dark ? '#FFFFFF' : undefined)} style={{ width, height: width / LOGO_ASPECT }} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center' },
});
