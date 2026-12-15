import { Image } from 'expo-image';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * Fallback (Android, web): expo-image. iOS uses pixel-sprite.ios.tsx, a native view that
 * scales by whole numbers with nearest-neighbor filtering.
 */
export function PixelSprite({ uri, size, style }: { uri: string; size: number; style?: StyleProp<ViewStyle> }) {
  return <Image source={{ uri }} contentFit="contain" cachePolicy="memory-disk" recyclingKey={uri} style={[{ width: size, height: size }, style as object]} />;
}
