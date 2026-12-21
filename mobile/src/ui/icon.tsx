import { Text, type ColorValue, type ImageSourcePropType, type StyleProp, type TextStyle } from 'react-native';

import { iconGlyphs, type IconName } from './icon-glyphs.generated';
import { iconImages, type IconImageName } from './icons.generated';
import { fonts, size as sizes, useTheme } from './theme';

export type { IconName };

export type IconProps = {
  /** Lucide icon name, the same set trainingcourt.app uses. */
  name: IconName;
  /** Display size in points. */
  size?: number;
  color?: ColorValue;
  style?: StyleProp<TextStyle>;
};

/**
 * PNG of a Lucide icon, only for the native tab bar, which cannot draw a font glyph. Images load
 * asynchronously after an over-the-air update, so don't use them anywhere else.
 */
export function iconSource(name: IconImageName): ImageSourcePropType {
  return iconImages[name];
}

/**
 * Lucide icon (stroke 2, as on the website), identical on iOS and Android. Drawn from the icon font,
 * which loads with the text fonts before the splash hides, so it never appears later than its row.
 */
export function Icon({ name, size = sizes.icon.md, color, style }: IconProps) {
  const { colors } = useTheme();
  return (
    <Text
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      allowFontScaling={false}
      selectable={false}
      style={[
        { width: size, height: size, fontFamily: fonts.icons, fontSize: size, lineHeight: size, textAlign: 'center', includeFontPadding: false, color: color ?? colors.text },
        style,
      ]}>
      {iconGlyphs[name]}
    </Text>
  );
}
