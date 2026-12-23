import { type ResultTriple } from '@training-court/core';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { locale } from '@/i18n';
import { DeckSprites, fonts, palette, radius, space } from '@/ui';

/**
 * TC Wrapped keeps one look in light and dark mode: bold gradients led by the app icon's indigo,
 * Geist headlines, white cards and big crisp sprites.
 */
export const ink = { text: palette.light.text, soft: '#334155', muted: palette.light.textSecondary, card: '#FFFFFF', line: '#E5E7EB', accent: '#4F5BFF' } as const;

export interface Band {
  fill: string;
  /** The gradient's other two colors. Text has to stay readable on all three (see the contrast test). */
  from: string;
  glow: string;
  text: string;
  soft: string;
  button: string;
  onButton: string;
}
const onBright = { text: '#020817', button: '#0F172A', onButton: '#F8FAFC' } as const;
export const BANDS = {
  indigo: { fill: '#4F5BFF', from: '#2A2CB4', glow: '#7A35E8', text: '#FFFFFF', soft: '#F5F6FF', button: '#FFFFFF', onButton: '#020817' },
  green: { fill: '#34D399', from: '#8CF0C6', glow: '#22C1C3', soft: '#0F2F2A', ...onBright },
  yellow: { fill: '#FFC83D', from: '#FFE58A', glow: '#FF9A3D', soft: '#3D2E00', ...onBright },
  coral: { fill: '#FF8370', from: '#FFB48F', glow: '#FF74A6', soft: '#3B0F0A', ...onBright },
} satisfies Record<string, Band>;
export type BandName = keyof typeof BANDS;

/** Where a slide's light falls, so two slides in the same color still look different. */
export interface Backdrop {
  /** Direction of the base gradient, in degrees. */
  angle: number;
  /** Centers of the glow color, in percent of the screen, and how far each reaches. */
  glows: [x: number, y: number, reach: number][];
  /** A court circle behind the sprites: center in percent, diameter as a share of the width. */
  ring?: [x: number, y: number, size: number];
}

export function BackdropView({ band, backdrop, width, height }: { band: Band; backdrop: Backdrop; width: number; height: number }) {
  const glows = backdrop.glows.map(([x, y, reach]) => `radial-gradient(circle at ${x}% ${y}%, ${band.glow} 0%, ${band.glow}00 ${reach}%)`);
  const ring = backdrop.ring;
  const d = ring ? ring[2] * width : 0;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: band.fill, backgroundImage: [...glows, `linear-gradient(${backdrop.angle}deg, ${band.from} 0%, ${band.fill} 62%)`].join(', ') }]}>
      {ring ? <View style={{ position: 'absolute', left: (ring[0] / 100) * width - d / 2, top: (ring[1] / 100) * height - d / 2, width: d, height: d, borderRadius: d / 2, borderWidth: d * 0.07, borderColor: 'rgba(255,255,255,0.2)' }} /> : null}
    </View>
  );
}

/** Text colors of the surface being drawn on: the slide's band, or a white card on top of it. */
export const SurfaceContext = createContext<{ text: string; soft: string }>(ink);

export const n = (value: number) => value.toLocaleString(locale());
export const pct = (rate: number) => `${Math.round(rate * 100)}%`;
export const recordText = ([w, l, ties]: ResultTriple) => (ties ? `${w}-${l}-${ties}` : `${w}-${l}`);

/**
 * 'wait': built ahead of time, off screen, holding its first frame. 'play': on screen.
 * 'done': shown finished (Reduce Motion, being shared, already seen, or a dev screenshot).
 */
export const MotionContext = createContext<'wait' | 'play' | 'done'>('play');

const type = {
  huge: { fontSize: 104, lineHeight: 108, fontFamily: fonts.bold, letterSpacing: -5 },
  title: { fontSize: 40, lineHeight: 44, fontFamily: fonts.bold, letterSpacing: -1.3 },
  stat: { fontSize: 32, lineHeight: 36, fontFamily: fonts.bold, letterSpacing: -0.9 },
  strong: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semibold, letterSpacing: -0.2 },
  body: { fontSize: 17, lineHeight: 24, fontFamily: fonts.sans },
  small: { fontSize: 13, lineHeight: 18, fontFamily: fonts.medium },
} satisfies Record<string, TextStyle>;

/** Slides are fixed-size pictures people share, so their text doesn't follow the system font size. */
export function T({ as = 'body', soft, color, style, lines, fit, children }: { as?: keyof typeof type; /** Quieter text, readable on both bands and cards. */ soft?: boolean; color?: string; style?: StyleProp<TextStyle>; lines?: number; fit?: boolean; children: ReactNode }) {
  const surface = useContext(SurfaceContext);
  // Thai stacks vowels and tone marks above the letters and needs taller lines.
  const tall = locale() === 'th' ? { lineHeight: type[as].lineHeight * 1.18 } : null;
  return (
    <Text allowFontScaling={false} lineBreakStrategyIOS={locale() === 'ko' ? 'hangul-word' : 'standard'} numberOfLines={lines ?? (fit ? 1 : undefined)} adjustsFontSizeToFit={fit} minimumFontScale={0.5} style={[type[as], tall, { color: color ?? (soft ? surface.soft : surface.text), fontVariant: ['tabular-nums'] }, style]}>
      {children}
    </Text>
  );
}

/** Slides content up into place, one piece after another. */
export function Rise({ order = 0, style, children }: { order?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const motion = useContext(MotionContext);
  const [value] = useState(() => new Animated.Value(motion === 'done' ? 1 : 0));
  useEffect(() => {
    if (motion === 'done') return value.setValue(1);
    if (motion === 'wait') return;
    const a = Animated.timing(value, { toValue: 1, delay: 120 + order * 130, duration: 520, easing: Easing.bezier(0.16, 0.78, 0.24, 1), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [motion, order, value]);
  return <Animated.View style={[style, { opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }]}>{children}</Animated.View>;
}

/** A sprite that drops in and then hops in place, like a party icon. */
export function Hopper({ deck, size, order = 0, style }: { deck: string | null; size: number; order?: number; style?: StyleProp<ViewStyle> }) {
  const motion = useContext(MotionContext);
  const [hop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (motion !== 'play') return;
    const up = (toValue: number, duration: number) => Animated.timing(hop, { toValue, duration, easing: toValue ? Easing.out(Easing.quad) : Easing.in(Easing.quad), useNativeDriver: true });
    const a = Animated.sequence([Animated.delay(700 + order * 210), Animated.loop(Animated.sequence([up(1, 170), up(0, 150), Animated.delay(1500 + order * 130)]))]);
    a.start();
    return () => a.stop();
  }, [motion, hop, order]);
  if (!deck) return null;
  return (
    <Rise order={order} style={style}>
      <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -Math.max(4, size * 0.07)] }) }] }}>
        <DeckSprites archetype={deck} size={size} />
      </Animated.View>
    </Rise>
  );
}

/** Counts up to the number. */
export function CountUp({ to, ...rest }: { to: number } & Omit<Parameters<typeof T>[0], 'children'>) {
  const motion = useContext(MotionContext);
  const [shown, setShown] = useState(motion === 'done' ? to : 0);
  const started = useRef<number | null>(null);
  useEffect(() => {
    if (motion !== 'play') return;
    const start = (started.current ??= Date.now());
    const timer = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 1100);
      setShown(Math.round(to * (1 - (1 - p) ** 3)));
      if (p === 1) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [motion, to]);
  return <T {...rest}>{n(motion === 'done' ? to : shown)}</T>;
}

/** A bar that grows from the bottom. */
export function Bar({ height, color, order }: { height: number; color: string; order: number }) {
  const motion = useContext(MotionContext);
  const [grow] = useState(() => new Animated.Value(motion === 'done' ? 1 : 0));
  useEffect(() => {
    if (motion === 'done') return grow.setValue(1);
    if (motion === 'wait') return;
    const a = Animated.timing(grow, { toValue: 1, delay: 350 + order * 45, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [motion, grow, order]);
  return <Animated.View style={{ height, borderRadius: radius.xxs, backgroundColor: color, transformOrigin: 'bottom', transform: [{ scaleY: grow }] }} />;
}

/** Wins in green, ties in gray and losses in red. The wins fill in from the left. */
export function ResultBar({ record: [wins, losses, ties], height }: { record: ResultTriple; height: number }) {
  const motion = useContext(MotionContext);
  const [grow] = useState(() => new Animated.Value(motion === 'done' ? 1 : 0));
  useEffect(() => {
    if (motion === 'done') return grow.setValue(1);
    if (motion === 'wait') return;
    const a = Animated.timing(grow, { toValue: 1, delay: 650, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [motion, grow]);
  const kept = wins + ties;
  return (
    <View style={[styles.result, { height, borderRadius: height / 2, backgroundColor: LOSS_CARD.fill }]}>
      {kept ? (
        <Animated.View style={[styles.resultKept, { width: `${(100 * kept) / (kept + losses)}%`, borderRightWidth: losses ? 2 : 0, transform: [{ scaleX: grow }] }]}>
          <View style={{ flex: wins, backgroundColor: WIN_CARD.fill }} />
          <View style={{ flex: ties, backgroundColor: '#CBD5E1' }} />
        </Animated.View>
      ) : null}
    </View>
  );
}

export interface CardTone {
  fill: string;
  border: string;
  text: string;
  soft: string;
}
export const WIN_CARD: CardTone = { fill: '#34D399', border: '#047857', text: '#020817', soft: '#0F2F2A' };
export const LOSS_CARD: CardTone = { fill: '#F87171', border: '#B91C1C', text: '#020817', soft: '#3B0A0A' };

export function WhiteCard({ tilt = 0, tone, style, children }: { tilt?: number; /** A solid result color in place of white. */ tone?: CardTone; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <SurfaceContext.Provider value={tone ?? ink}>
      <View style={[styles.card, tone ? { backgroundColor: tone.fill, borderWidth: 4, borderColor: tone.border } : null, tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null, style]}>{children}</View>
    </SurfaceContext.Provider>
  );
}

export function Pill({ children, fill = palette.light.surfaceMuted, color = ink.soft }: { children: ReactNode; fill?: string; color?: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: fill }]}>
      <T as="small" color={color}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: ink.card, borderRadius: radius.lg, borderCurve: 'continuous', padding: space.xl, boxShadow: '0 12px 28px rgba(2,8,23,0.22)' },
  result: { flex: 1, overflow: 'hidden' },
  resultKept: { height: '100%', flexDirection: 'row', borderRightColor: ink.card, transformOrigin: 'left' },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 5 },
});
