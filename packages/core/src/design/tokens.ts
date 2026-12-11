/**
 * Training Court design tokens: the single source of truth for the brand and UI look & feel.
 *
 * Pure TypeScript (no React / React Native imports) so the mobile app, the website and a future
 * desktop target can all consume the same values. Components must read sizes, spacing, type,
 * radii and colors from here instead of hard-coding numbers.
 */

/* ------------------------------------------------------------------ brand */

/** "Court Indigo": the Training Court brand ramp (evolved from the original #4F5BFF periwinkle). */
export const brand = {
  50: '#F1F2FF',
  100: '#E4E6FF',
  200: '#CBCFFF',
  300: '#A8AEFF',
  400: '#8089FF',
  500: '#5462FF',
  600: '#4049EE',
  700: '#3237C9',
  800: '#2A2E9F',
  900: '#24287A',
  950: '#14163F',
} as const;

/** Neutral ramp (zinc, as in shadcn/ui). */
export const neutral = {
  0: '#FFFFFF',
  50: '#FAFAFA',
  100: '#F4F4F5',
  150: '#ECECEF',
  200: '#E4E4E7',
  300: '#D4D4D8',
  400: '#A1A1AA',
  500: '#71717A',
  600: '#52525B',
  700: '#3F3F46',
  800: '#27272A',
  850: '#1D1D20',
  900: '#18181B',
  950: '#09090B',
  1000: '#000000',
} as const;

/* ------------------------------------------------------------------ color */

export interface Palette {
  /** Page background (grouped-list gray in light, true black in dark like iOS). */
  background: string;
  /** Raised content: cards, rows, sheets. */
  surface: string;
  /** Inset/secondary fill: inputs, segmented tracks, placeholder sprites. */
  surfaceMuted: string;
  /** Fallback for Liquid Glass where the system effect is unavailable. */
  surfaceGlass: string;
  border: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  win: string;
  winSoft: string;
  loss: string;
  lossSoft: string;
  tie: string;
  tieSoft: string;
  prize: string;
  /** Brand hero gradient (sign-in, splash). */
  heroFrom: string;
  heroTo: string;
}

export const palette: { light: Palette; dark: Palette } = {
  light: {
    background: '#F2F2F7',
    surface: neutral[0],
    surfaceMuted: '#EEEEF3',
    surfaceGlass: 'rgba(255,255,255,0.72)',
    border: 'rgba(9,9,11,0.07)',
    text: neutral[950],
    textSecondary: neutral[600],
    textTertiary: neutral[400],
    accent: brand[500],
    accentSoft: 'rgba(84,98,255,0.11)',
    onAccent: neutral[0],
    win: '#16A34A',
    winSoft: 'rgba(22,163,74,0.12)',
    loss: '#E5484D',
    lossSoft: 'rgba(229,72,77,0.12)',
    tie: '#8E8E93',
    tieSoft: 'rgba(142,142,147,0.16)',
    prize: '#F5B517',
    heroFrom: brand[200],
    heroTo: '#F2F2F7',
  },
  dark: {
    background: neutral[1000],
    surface: '#151518',
    surfaceMuted: '#222227',
    surfaceGlass: 'rgba(28,28,32,0.72)',
    border: 'rgba(255,255,255,0.08)',
    text: neutral[50],
    textSecondary: neutral[400],
    textTertiary: '#63636E',
    accent: brand[400],
    accentSoft: 'rgba(128,137,255,0.18)',
    onAccent: neutral[0],
    win: '#30D17C',
    winSoft: 'rgba(48,209,124,0.16)',
    loss: '#FF5C63',
    lossSoft: 'rgba(255,92,99,0.16)',
    tie: '#8E8E93',
    tieSoft: 'rgba(142,142,147,0.22)',
    prize: '#FFC93D',
    heroFrom: brand[900],
    heroTo: neutral[1000],
  },
};

/* ------------------------------------------------------------------ type */

/**
 * Type pairing: SF Pro (system sans) for UI text, SF Pro Rounded for numbers, badges and the
 * wordmark. Sizes follow the iOS Dynamic Type "Large" defaults.
 */
export type FontFamilyRole = 'sans' | 'rounded' | 'mono';
export type FontWeight = '400' | '500' | '600' | '700' | '800' | '900';

export const fontWeight = { regular: '400', medium: '500', semibold: '600', bold: '700', heavy: '800', black: '900' } as const satisfies Record<string, FontWeight>;

export interface TypeStyle {
  fontSize: number;
  lineHeight: number;
  fontWeight: FontWeight;
  letterSpacing?: number;
  family: FontFamilyRole;
  uppercase?: boolean;
  tabular?: boolean;
}

export const typeScale = {
  /** Brand wordmark / hero titles. */
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.4, family: 'rounded' },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.3, family: 'sans' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2, family: 'sans' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', family: 'sans' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', family: 'sans' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', family: 'sans' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', family: 'sans' },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400', family: 'sans' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', family: 'sans' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', family: 'sans' },
  /** Section labels: small caps-style, tracked. */
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.6, family: 'sans', uppercase: true },
  /** Big numbers (record, win rate). */
  stat: { fontSize: 32, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, family: 'rounded', tabular: true },
  statSmall: { fontSize: 20, lineHeight: 24, fontWeight: '700', family: 'rounded', tabular: true },
  /** W / L / T chips and WIN / LOSS / TIE pills. */
  badge: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 0.4, family: 'rounded', tabular: true },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: '400', family: 'mono' },
} as const satisfies Record<string, TypeStyle>;

export type TypeRole = keyof typeof typeScale;

/* ------------------------------------------------------------------ layout */

/** 4pt spacing scale. */
export const space = { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Component sizes. Sprite boxes are multiples of 16pt so ~44px Limitless sprites get whole-number scale factors on 2x and 3x screens. */
export const size = {
  sprite: { sm: 32, md: 48, lg: 64, xl: 80, hero: 96 },
  icon: { xs: 12, sm: 16, md: 20, lg: 24, xl: 28, hero: 32 },
  badge: { chip: 22, sm: 24, pillWidth: 52, pillHeight: 26 },
  control: { sm: 32, md: 44, lg: 52 },
  avatar: { md: 40, lg: 72 },
  iconTile: 64,
  roundNumber: 30,
  hairline: 0.5,
  /** Outline on selected cells/slots and error cards. */
  borderSelected: 1.5,
  prizeDot: { width: 8, height: 11, radius: 2 },
  formDot: 8,
  timelineMarker: 3,
  sheetActionWidth: 80,
  deckCell: 48,
  deckSlot: 104,
  contentMaxWidth: 720,
  formMaxWidth: 440,
  inputMinHeight: 48,
  /** Settings-style label + control row (pickers, date fields). */
  formRowMinHeight: 44,
  /** Fixed-width YYYY-MM-DD input on web/desktop. */
  dateInputWidth: 160,
  /** Leading label column in form rows ("Game 1"). */
  formLabelWidth: 64,
  editorMinHeight: 140,
  editorMaxHeight: 220,
} as const;

export const opacity = { pressed: 0.82, disabled: 0.4, muted: 0.6 } as const;
export const pressScale = { card: 0.985, button: 0.97 } as const;
export const hitSlop = { sm: 8, md: 12 } as const;

/** Reserved space below scrolling content so the floating tab bar never covers the last row. */
export const layout = { tabBarClearance: 120, sheetBottomClearance: 48, gutter: space.lg, cardPadding: space.lg, rowGap: space.sm } as const;

/** Per-game result columns: fixed so W/L/T line up vertically across list rows. */
export const gameColumns = { slots: 3, gap: 3 } as const;
export const gameColumnsWidth = gameColumns.slots * size.badge.chip + (gameColumns.slots - 1) * gameColumns.gap;

export const tokens = { brand, neutral, palette, typeScale, fontWeight, space, radius, size, opacity, pressScale, hitSlop, layout, gameColumns, gameColumnsWidth } as const;
