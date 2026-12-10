import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { fonts, useTheme, type Palette } from './theme';

export type TextVariant =
  | 'largeTitle' | 'title' | 'title2' | 'headline' | 'body' | 'callout'
  | 'subhead' | 'footnote' | 'caption' | 'overline' | 'stat' | 'statSmall' | 'mono';

export type TextTone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'win' | 'loss' | 'tie' | 'onAccent';

const variants: Record<TextVariant, TextStyle> = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: 0.2 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22 },
  callout: { fontSize: 16, lineHeight: 21 },
  subhead: { fontSize: 15, lineHeight: 20 },
  footnote: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  overline: { fontSize: 11, lineHeight: 13, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' },
  stat: { fontSize: 34, lineHeight: 38, fontWeight: '800', fontFamily: fonts.rounded, fontVariant: ['tabular-nums'] },
  statSmall: { fontSize: 20, lineHeight: 24, fontWeight: '700', fontFamily: fonts.rounded, fontVariant: ['tabular-nums'] },
  mono: { fontSize: 13, lineHeight: 18, fontFamily: fonts.mono },
};

const toneColor = (tone: TextTone, c: Palette) =>
  ({
    primary: c.text,
    secondary: c.textSecondary,
    tertiary: c.textTertiary,
    accent: c.accent,
    win: c.win,
    loss: c.loss,
    tie: c.tie,
    onAccent: c.onAccent,
  })[tone];

export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone; rounded?: boolean; weight?: TextStyle['fontWeight'] };

export function Text({ variant = 'body', tone = 'primary', rounded, weight, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[
        variants[variant],
        { color: toneColor(tone, colors) },
        rounded && { fontFamily: fonts.rounded },
        weight && { fontWeight: weight },
        style,
      ]}
    />
  );
}
