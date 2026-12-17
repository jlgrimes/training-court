import { Image } from 'expo-image';
import type { ColorValue, ImageSourcePropType, ImageStyle, StyleProp } from 'react-native';

import { ICON_SIZES, icons, type IconName } from './icons.generated';
import { size as sizes, useTheme } from './theme';

export type { IconName };

export type IconProps = {
  /** Lucide icon name, the same set trainingcourt.app uses. */
  name: IconName;
  /** Display size in points. Picks the PNG rendered for the nearest generated size. */
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ImageStyle>;
};

function nearestSize(points: number) {
  let best: (typeof ICON_SIZES)[number] = ICON_SIZES[0];
  for (const s of ICON_SIZES) if (Math.abs(s - points) < Math.abs(best - points)) best = s;
  return best;
}

/**
 * Image source of a Lucide icon, for native surfaces that take images instead of React views:
 * native tab bar icons, iOS native header items and menu items. The PNGs are black templates, so
 * those surfaces tint them with their own colour.
 */
export function iconSource(name: IconName, size: number = sizes.icon.lg): ImageSourcePropType {
  return icons[name][nearestSize(size)] as ImageSourcePropType;
}

/** Lucide icon (stroke 2, as on the website), identical on iOS and Android. */
export function Icon({ name, size = sizes.icon.md, color, style }: IconProps) {
  const { colors } = useTheme();
  return (
    <Image
      source={iconSource(name, size) as number}
      tintColor={(color ?? colors.text) as string}
      contentFit="contain"
      style={[{ width: size, height: size }, style]}
    />
  );
}
