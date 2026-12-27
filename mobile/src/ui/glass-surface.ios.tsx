import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';

import { FallbackGlassSurface } from './glass-surface.fallback';
import type { GlassSurfaceProps } from './glass-surface.types';

export type { GlassSurfaceProps } from './glass-surface.types';

const liquidGlass = (() => {
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

/** iOS 26+: native Liquid Glass. Older iOS falls back to a translucent surface. */
export function GlassSurface({ variant = 'regular', interactive, tint, style, ...rest }: GlassSurfaceProps) {
  if (!liquidGlass) return <FallbackGlassSurface {...rest} style={style} tint={tint} />;
  return <GlassView {...rest} glassEffectStyle={variant} isInteractive={interactive} tintColor={tint} style={[{ overflow: 'hidden' }, style]} />;
}
