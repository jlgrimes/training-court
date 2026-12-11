import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { fonts, fontWeight, typeScale, useTheme, type Palette, type TypeRole } from './theme';

export type TextVariant = TypeRole;
export type TextTone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'win' | 'loss' | 'tie' | 'onAccent';
export type TextWeight = keyof typeof fontWeight;

const toStyle = (role: TypeRole): TextStyle => {
  const t = typeScale[role] as (typeof typeScale)[TypeRole] & { letterSpacing?: number; uppercase?: boolean; tabular?: boolean };
  return {
    fontSize: t.fontSize,
    lineHeight: t.lineHeight,
    fontWeight: t.fontWeight,
    letterSpacing: t.letterSpacing,
    fontFamily: fonts[t.family],
    textTransform: t.uppercase ? 'uppercase' : undefined,
    fontVariant: t.tabular ? ['tabular-nums'] : undefined,
  };
};

const variants = Object.fromEntries((Object.keys(typeScale) as TypeRole[]).map((r) => [r, toStyle(r)])) as Record<TypeRole, TextStyle>;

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

export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone; rounded?: boolean; weight?: TextWeight; align?: 'left' | 'center' | 'right' };

/** The only text primitive: every string in the app is one of the type roles from the tokens. */
export function Text({ variant = 'body', tone = 'primary', rounded, weight, align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[
        variants[variant],
        { color: toneColor(tone, colors) },
        rounded && { fontFamily: fonts.rounded },
        weight && { fontWeight: fontWeight[weight] },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
