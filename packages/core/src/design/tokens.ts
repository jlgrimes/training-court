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
  /** Page background: white in light, slate-950 in dark, like the website. */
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
  /** Row fills, same as the website's result-tinted rows (logs list, tournament rounds). */
  rowWin: string;
  rowLoss: string;
  rowTie: string;
  /** Result text on tinted log rows (emerald-700 / red-700 light; emerald-300 / red-300 dark). */
  rowWinText: string;
  rowLossText: string;
  rowTieText: string;
  /** Result text on tinted round rows (emerald-600 / red-600 / yellow-600 light). */
  rowWinTextStrong: string;
  rowLossTextStrong: string;
  rowTieTextStrong: string;
  /** Website primary button: dark navy (slate-900) in light, near-white in dark. */
  buttonPrimary: string;
  onButtonPrimary: string;
  /** 1 pt divider between connected list rows (logs, rounds). Opaque so it reads the same on every row fill and on both platforms. */
  divider: string;
  /** Press feedback overlay (Android ripple, pressed rows). */
  pressOverlay: string;
  /** Dim behind full-screen overlays (card inspect). */
  scrim: string;
  /** Content on saturated fills that stays white in both themes (swipe actions, damage chips). */
  onFill: string;
  /** Brand hero gradient (sign-in, splash). */
  heroFrom: string;
  heroTo: string;
}

export const palette: { light: Palette; dark: Palette } = {
  // Neutrals follow the website's shadcn theme (app/globals.css): white / slate backgrounds,
  // slate muted text and borders. Result fills are the website's row colors (Tailwind
  // emerald / red / yellow 100 in light, 900 in dark).
  light: {
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F5F9',
    surfaceGlass: 'rgba(255,255,255,0.72)',
    border: '#E2E8F0',
    text: '#020817',
    textSecondary: '#64748B',
    textTertiary: '#94A3B8',
    accent: brand[500],
    accentSoft: 'rgba(84,98,255,0.11)',
    onAccent: '#FFFFFF',
    win: '#16A34A',
    winSoft: 'rgba(22,163,74,0.12)',
    loss: '#E5484D',
    lossSoft: 'rgba(229,72,77,0.12)',
    tie: '#8E8E93',
    tieSoft: 'rgba(142,142,147,0.16)',
    prize: '#F5B517',
    heroFrom: brand[200],
    heroTo: '#FFFFFF',
    rowWin: '#D1FAE5',
    rowLoss: '#FEE2E2',
    rowTie: '#FEF9C3',
    rowWinText: '#047857',
    rowLossText: '#B91C1C',
    rowTieText: '#A16207',
    rowWinTextStrong: '#059669',
    rowLossTextStrong: '#DC2626',
    rowTieTextStrong: '#CA8A04',
    buttonPrimary: '#0F172A',
    onButtonPrimary: '#F8FAFC',
    // black 22% over white
    divider: '#C7C7C7',
    pressOverlay: 'rgba(0,0,0,0.08)',
    scrim: 'rgba(0,0,0,0.72)',
    onFill: '#FFFFFF',
  },
  dark: {
    background: '#020817',
    surface: '#020817',
    surfaceMuted: '#1E293B',
    surfaceGlass: 'rgba(15,23,42,0.72)',
    border: '#1E293B',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textTertiary: '#64748B',
    accent: brand[400],
    accentSoft: 'rgba(128,137,255,0.18)',
    onAccent: '#FFFFFF',
    win: '#30D17C',
    winSoft: 'rgba(48,209,124,0.16)',
    loss: '#FF5C63',
    lossSoft: 'rgba(255,92,99,0.16)',
    tie: '#8E8E93',
    tieSoft: 'rgba(142,142,147,0.22)',
    prize: '#FFC93D',
    heroFrom: brand[900],
    heroTo: '#020817',
    rowWin: '#064E3B',
    rowLoss: '#7F1D1D',
    rowTie: '#713F12',
    rowWinText: '#6EE7B7',
    rowLossText: '#FCA5A5',
    rowTieText: '#FDE047',
    rowWinTextStrong: '#6EE7B7',
    rowLossTextStrong: '#FCA5A5',
    rowTieTextStrong: '#FDE047',
    buttonPrimary: '#F8FAFC',
    onButtonPrimary: '#0F172A',
    // white 28% over #020817
    divider: '#494D58',
    pressOverlay: 'rgba(255,255,255,0.12)',
    scrim: 'rgba(0,0,0,0.72)',
    onFill: '#FFFFFF',
  },
};

/**
 * Replay card and badge colors from the website's replay (ReplayBoard.module.css). Fixed in both
 * themes: they paint cards and counters, not UI chrome.
 */
export const replayMat = {
  border: '#CBD5D1',
  from: '#E9F1E9',
  to: '#D7E6DE',
  ink: '#36534B',
  line: 'rgba(102,138,117,0.18)',
  dotMine: '#337B9C',
  dotOpp: '#5F8074',
  countBg: '#FAFCF7',
  countBorder: '#C6D0C3',
  countInk: '#354B40',
  damage: '#0F172A',
  faceBg: '#F8FAF6',
  faceBorder: '#AABCB0',
  faceInk: '#324A40',
  back: '#064576',
  stadiumBg: '#DFEBE0',
} as const;

/* ------------------------------------------------------------------ type */

/**
 * Type: Geist Sans, the website's font (app/layout.tsx), for every role. Sizes follow the iOS
 * Dynamic Type "Large" defaults.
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
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.4, family: 'sans' },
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
  stat: { fontSize: 32, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5, family: 'sans', tabular: true },
  statSmall: { fontSize: 20, lineHeight: 24, fontWeight: '700', family: 'sans', tabular: true },
  /** W / L / T chips and WIN / LOSS / TIE pills. */
  badge: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 0.4, family: 'sans', tabular: true },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: '400', family: 'mono' },
  /** Per-game result letters on round rows (WLW): website TournamentRound, 16px bold, tracking-wider. */
  roundResult: { fontSize: 16, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8, family: 'sans' },
  /** Tiny labels on replay board cards (status chips). */
  micro: { fontSize: 9, lineHeight: 11, fontWeight: '600', family: 'sans' },
} as const satisfies Record<string, TypeStyle>;

export type TypeRole = keyof typeof typeScale;

/* ------------------------------------------------------------------ layout */

/** 4pt spacing scale. */
export const space = { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = { xxs: 4, xs: 6, sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Component sizes. Sprite boxes are multiples of 16pt so ~44px Limitless sprites get whole-number scale factors on 2x and 3x screens. */
export const size = {
  sprite: { sm: 32, md: 48, lg: 64, xl: 80, hero: 96 },
  /** Lucide icon display sizes (each has a pre-rendered PNG, see mobile/scripts/gen-icons.mjs). tab = native tab bar. */
  icon: { xs: 12, sm: 16, md: 20, lg: 24, tab: 25, xl: 28, hero: 32 },
  badge: { chip: 22, sm: 24, pillWidth: 52, pillHeight: 26 },
  control: { sm: 32, md: 44, lg: 52 },
  avatar: { md: 40, lg: 72 },
  iconTile: 64,
  roundNumber: 30,
  hairline: 0.5,
  /** Divider between connected list rows: a full point on iOS and Android (a hairline rounds to 0 px on some Android rows). */
  divider: 1,
  /** Outlines on chips and small boxes. */
  border: 1,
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
  /** Original logo wordmark widths (hero = sign-in, like the website landing page at 240px). */
  logoWidth: 150,
  logoWidthHero: 240,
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

export const tokens = { brand, neutral, palette, replayMat, typeScale, fontWeight, space, radius, size, opacity, pressScale, hitSlop, layout, gameColumns, gameColumnsWidth } as const;
