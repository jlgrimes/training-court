import type { StyleProp, ViewStyle } from 'react-native';

import { PixelSpriteView } from '../../modules/pixel-sprite';

/**
 * Android: native view drawing the sprite with bitmap filtering off (nearest neighbor), scaled by
 * the largest whole-number factor that fits the box: the CSS image-rendering: pixelated look, same
 * as iOS (pixel-sprite.ios.tsx). expo-image, used for web, always resamples smoothly (blurry).
 */
export function PixelSprite({ uri, size, style }: { uri: string; size: number; style?: StyleProp<ViewStyle> }) {
  return <PixelSpriteView uri={uri} style={[{ width: size, height: size }, style]} />;
}
