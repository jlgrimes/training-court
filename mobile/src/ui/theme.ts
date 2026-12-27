import { designTokens } from '@training-court/core';
import { StyleSheet, useColorScheme } from 'react-native';

/**
 * React Native view of the shared design tokens (packages/core/src/design/tokens.ts).
 * Everything in src/ui and the app reads sizes, spacing, type and colors from here.
 */
export type Palette = designTokens.Palette;
export type TypeRole = designTokens.TypeRole;

export const { brand, palette, replayMat, typeScale, fontWeight, space, radius, size, opacity, pressScale, hitSlop, layout, gameColumns, gameColumnsWidth } = designTokens;

/** One physical pixel, for separators and card outlines. */
export const hairline = StyleSheet.hairlineWidth;

/**
 * Geist Sans, the website's typeface. Each weight is its own font file, so text picks the file for
 * its weight (see fontForWeight) instead of relying on synthetic bolding.
 */
export const fonts = {
  sans: 'Geist-Regular',
  medium: 'Geist-Medium',
  semibold: 'Geist-SemiBold',
  bold: 'Geist-Bold',
  /** Geist Mono (the website's mono), bundled so iOS and Android draw the same glyphs. */
  mono: 'GeistMono-Regular',
  monoSemibold: 'GeistMono-SemiBold',
  /** Lucide icons as a font (scripts/gen-icon-font.py). */
  icons: 'TCIcons',
};

/** Font files to load at startup (expo-font). */
export const fontAssets = {
  'Geist-Regular': require('../../assets/fonts/Geist-Regular.ttf'),
  'Geist-Medium': require('../../assets/fonts/Geist-Medium.ttf'),
  'Geist-SemiBold': require('../../assets/fonts/Geist-SemiBold.ttf'),
  'Geist-Bold': require('../../assets/fonts/Geist-Bold.ttf'),
  'GeistMono-Regular': require('../../assets/fonts/GeistMono-Regular.ttf'),
  'GeistMono-SemiBold': require('../../assets/fonts/GeistMono-SemiBold.ttf'),
  TCIcons: require('../../assets/fonts/TCIcons.ttf'),
};

export function fontForWeight(weight: string | undefined, mono = false) {
  const w = Number(weight ?? 400);
  if (mono) return w >= 600 ? fonts.monoSemibold : fonts.mono;
  if (w >= 700) return fonts.bold;
  if (w >= 600) return fonts.semibold;
  if (w >= 500) return fonts.medium;
  return fonts.sans;
}

export function useTheme() {
  const dark = useColorScheme() === 'dark';
  return { dark, colors: dark ? palette.dark : palette.light, radius, space, size, fonts };
}

export type Theme = ReturnType<typeof useTheme>;
