import type { StyleProp, ViewStyle } from 'react-native';

import { PixelSpriteView } from '../../modules/pixel-sprite';

/**
 * iOS: native UIImageView with nearest-neighbor filtering (the CSS image-rendering: pixelated
 * look), scaled by the largest whole-number factor that fits the box so every source pixel
 * maps to an even block of screen pixels.
 */
export function PixelSprite({ uri, size, style }: { uri: string; size: number; style?: StyleProp<ViewStyle> }) {
  return <PixelSpriteView uri={uri} style={[{ width: size, height: size }, style]} />;
}
