import { Platform, useColorScheme } from 'react-native';

/**
 * Design tokens for Training Court. Everything in src/ui reads from here, so a desktop
 * target (react-native-web, react-native-macos, react-native-windows) only needs these
 * tokens and React Native primitives.
 */
export interface Palette {
  background: string;
  backgroundTint: string;
  surface: string;
  surfaceMuted: string;
  surfaceGlass: string;
  border: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  win: string;
  loss: string;
  tie: string;
  prize: string;
}

export const palette: { light: Palette; dark: Palette } = {
  light: {
    background: '#F2F2F7',
    backgroundTint: '#E6E9FF',
    surface: '#FFFFFF',
    surfaceMuted: '#EDEDF2',
    surfaceGlass: 'rgba(255,255,255,0.72)',
    border: 'rgba(9,9,11,0.08)',
    text: '#09090B',
    textSecondary: '#52525B',
    textTertiary: '#A1A1AA',
    accent: '#4F5BFF',
    accentSoft: 'rgba(79,91,255,0.12)',
    onAccent: '#FFFFFF',
    win: '#18A957',
    loss: '#E5484D',
    tie: '#8E8E93',
    prize: '#F5B517',
  },
  dark: {
    background: '#000000',
    backgroundTint: '#12153A',
    surface: '#16161A',
    surfaceMuted: '#232329',
    surfaceGlass: 'rgba(28,28,32,0.72)',
    border: 'rgba(255,255,255,0.08)',
    text: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textTertiary: '#63636E',
    accent: '#7C86FF',
    accentSoft: 'rgba(124,134,255,0.18)',
    onAccent: '#FFFFFF',
    win: '#30D17C',
    loss: '#FF5C63',
    tie: '#8E8E93',
    prize: '#FFC93D',
  },
};

export const radius = { sm: 10, md: 14, lg: 22, xl: 28, pill: 999 } as const;
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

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
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return { dark, colors: dark ? palette.dark : palette.light, radius, space, fonts };
}

export type Theme = ReturnType<typeof useTheme>;
