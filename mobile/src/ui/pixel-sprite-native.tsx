import { useEffect, useState } from 'react';
import { Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';

import { PixelSpriteView } from '../../modules/pixel-sprite';

/**
 * Sizing copied from trainingcourt.app (SpriteFromUrl): every sprite is fit into a size x size box
 * (CSS object-contain, so the longer side fills it) and drawn pixelated (image-rendering: pixelated).
 * A small source like Dragapult fills its box just like Gardevoir does, instead of keeping its tiny
 * native size.
 */
export function spriteFit(size: number, src: { w: number; h: number }) {
  return Math.min(size / src.w, size / src.h);
}

const known = new Map<string, { w: number; h: number }>();
/** Sources that failed to load (e.g. a sprite Limitless doesn't have), so remounted rows report it at once. */
const missing = new Set<string>();

function useSourceSize(uri: string, onError?: () => void) {
  const [size, setSize] = useState(() => known.get(uri) ?? null);
  useEffect(() => {
    if (known.has(uri)) return;
    if (missing.has(uri)) {
      onError?.();
      return;
    }
    let live = true;
    try {
      Image.getSize(
        uri,
        (w, h) => {
          known.set(uri, { w, h });
          if (live) setSize({ w, h });
        },
        () => {
          missing.add(uri);
          if (live) onError?.();
        },
      );
    } catch {
      // No image loader (tests): the sprite just doesn't draw.
    }
    return () => {
      live = false;
    };
    // Only a new source re-measures; onError is read when the result arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);
  return known.get(uri) ?? size;
}

/**
 * iOS and Android share this: the native nearest-neighbor view draws the source 1:1 in device pixels
 * (its box is the source size plus half a pixel, so its whole-number fit lands on 1), and a transform
 * scales it up to the web's object-contain size. The scale is applied to the view's layer (iOS, with
 * the nearest magnification filter) or render node (Android, bitmap filtering off), so edges stay
 * crisp at any factor. onError fires when the source can't be loaded (PokemonSprite then falls back).
 */
export function PixelSprite({ uri, size, style, onError }: { uri: string; size: number; style?: StyleProp<ViewStyle>; onError?: () => void }) {
  const src = useSourceSize(uri, onError);
  const ratio = PixelRatio.get();
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      {src ? (
        <PixelSpriteView
          uri={uri}
          style={{ width: (src.w + 0.5) / ratio, height: (src.h + 0.5) / ratio, transform: [{ scale: spriteFit(size, src) * ratio }] }}
        />
      ) : null}
    </View>
  );
}
