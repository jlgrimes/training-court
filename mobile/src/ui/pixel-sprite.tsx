import { Image } from 'expo-image';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * Fallback (web): expo-image. iOS and Android use native views (pixel-sprite.ios.tsx / .android.tsx) that
 * scale by whole numbers with nearest-neighbor filtering (the CSS pixelated look). Web: smooth scaling for now.
 */
export function PixelSprite({ uri, size, style, onError }: { uri: string; size: number; style?: StyleProp<ViewStyle>; onError?: () => void }) {
  return <Image source={{ uri }} contentFit="contain" cachePolicy="memory-disk" recyclingKey={uri} onError={onError} style={[{ width: size, height: size }, style as object]} />;
}
