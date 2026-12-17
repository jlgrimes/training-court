import { requireNativeView } from 'expo';
import type { StyleProp, ViewStyle } from 'react-native';

export type PixelSpriteViewProps = { uri: string; style?: StyleProp<ViewStyle> };

/** Native nearest-neighbor sprite view (iOS and Android; see src/ui/pixel-sprite.tsx for web). */
export const PixelSpriteView = requireNativeView<PixelSpriteViewProps>('PixelSprite');
