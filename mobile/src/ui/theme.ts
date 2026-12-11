import { designTokens } from '@training-court/core';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

/**
 * React Native view of the shared design tokens (packages/core/src/design/tokens.ts).
 * Everything in src/ui and the app reads sizes, spacing, type and colors from here.
 */
export type Palette = designTokens.Palette;
export type TypeRole = designTokens.TypeRole;

export const { brand, palette, typeScale, fontWeight, space, radius, size, opacity, pressScale, hitSlop, layout, gameColumns, gameColumnsWidth } = designTokens;

/** One physical pixel, for separators and card outlines. */
export const hairline = StyleSheet.hairlineWidth;

export const fonts = Platform.select({
  ios: { sans: undefined, rounded: 'ui-rounded', mono: 'ui-monospace' },
  web: {
    sans: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
    rounded: 'ui-rounded, SF Pro Rounded, system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
  default: { sans: undefined, rounded: undefined, mono: 'monospace' },
}) as { sans?: string; rounded?: string; mono: string };

export function useTheme() {
  const dark = useColorScheme() === 'dark';
  return { dark, colors: dark ? palette.dark : palette.light, radius, space, size, fonts };
}

export type Theme = ReturnType<typeof useTheme>;
