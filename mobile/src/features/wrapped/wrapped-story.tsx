import type { Wrapped } from '@training-court/core';
import { Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type Ref } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, PixelRatio, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { TournamentPreview } from '@/features/tournaments/tournament-preview';
import { t } from '@/i18n';
import { haptics, Icon, opacity, radius, size, space, Wordmark } from '@/ui';

import { BackdropView, BANDS, MotionContext, SurfaceContext, T, type Band } from './wrapped-parts';
import { wrappedSlides, type Slide } from './wrapped-slides';

const SLIDE_MS = 7000;
const MOVE_MS = 420;
/** Slides next door are built once this one's entrance is over, so building them never interrupts a move. */
const SETTLE_MS = 1700;
/** How far a slide drifts sideways while it fades in or out. */
const DRIFT = 56;
/** A longer touch is a pause, not a tap. */
const HOLD_MS = 260;
const CHROME_TOP = 64;
const CHROME_BOTTOM = 76;
/** The shared picture is a 9:16 story (1080 x 1920) from every device, laid out at this size. */
const CARD = { width: 405, height: 720, top: 76, bottom: 60 };

type Props = { data: Wrapped; name: string | null; onClose: () => void; /** Dev screenshots: open on this slide, finished and paused. */ still?: number; /** Dev export run: share right away and hand over the picture. */ onExport?: (uri: string) => void };

/** Full-screen story: tap right or left to move, hold to pause, share any slide as a picture. */
export function WrappedStory({ data, name, onClose, still, onExport }: Props) {
  const slides = useMemo(() => wrappedSlides(data), [data]);
  // `from` is the slide on its way out, and the center of what's mounted until this one has settled.
  const [{ index, from }, setAt] = useState(() => {
    const start = Math.min(still ?? 0, slides.length - 1);
    return { index: start, from: start };
  });
  const [held, setHeld] = useState(false);
  const [reader, setReader] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [capture, setCapture] = useState<string | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  // Slides, backgrounds and buttons all follow this one value, so quick taps continue from wherever it is.
  const [position] = useState(() => new Animated.Value(index));
  const elapsed = useRef(0);
  const pressedAt = useRef(0);
  const card = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();

  const last = index === slides.length - 1;
  const paused = still !== undefined || held || reader || sharing || !!capture;
  const bands = slides.map((s): Band => BANDS[s.band]);
  const band = bands[index];
  // iPad and iPhone Duo: keep the phone layout in the middle of the band.
  const width = Math.min(window.width, 480) - 2 * space.xxl;
  const top = insets.top + CHROME_TOP;
  const bottom = insets.bottom + CHROME_BOTTOM;
  const height = window.height - top - bottom;
  // Slides are designed for the share card's height. Shorter phones show that layout smaller instead of squeezing it.
  const fit = Math.min(1, height / (CARD.height - CARD.top - CARD.bottom));

  const go = (step: number) => {
    const next = Math.max(0, index + step);
    if (next >= slides.length) return;
    elapsed.current = 0;
    progress.setValue(0);
    if (next !== index) setAt({ index: next, from: index });
  };

  useEffect(() => {
    const settled = setTimeout(() => setAt({ index, from: index }), SETTLE_MS);
    if (reduced || still !== undefined) {
      position.setValue(index);
      return () => clearTimeout(settled);
    }
    const move = Animated.timing(position, { toValue: index, duration: MOVE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    move.start();
    return () => {
      clearTimeout(settled);
      move.stop();
    };
  }, [index, position, reduced, still]);

  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (paused) return;
    const animation = Animated.timing(progress, { toValue: 1, duration: SLIDE_MS * (1 - elapsed.current), easing: Easing.linear, useNativeDriver: true });
    animation.start(({ finished }) => {
      if (!finished) return;
      if (last) return;
      elapsed.current = 0;
      progress.setValue(0);
      setAt({ index: index + 1, from: index });
    });
    return () => progress.stopAnimation((value) => { elapsed.current = value; });
  }, [paused, index, last, progress]);

  useEffect(() => () => { if (capture) releaseCapture(capture); }, [capture]);

  const exporting = !!onExport;
  useEffect(() => {
    if (!exporting) return;
    // Long enough for sprites to load.
    const timer = setTimeout(() => setSharing(true), 900);
    return () => clearTimeout(timer);
  }, [exporting]);

  useEffect(() => {
    if (!sharing) return;
    let cancelled = false;
    // Off-screen sprites come from the cache, but still need a moment to draw.
    const timer = setTimeout(async () => {
      try {
        const unit = Platform.OS === 'ios' ? PixelRatio.get() : 1;
        const uri = await captureRef(card, { format: 'png', result: 'tmpfile', width: 1080 / unit, height: 1920 / unit });
        if (cancelled) releaseCapture(uri);
        else if (onExport) onExport(uri);
        else setCapture(uri);
      } catch (e) {
        if (!cancelled) Alert.alert(t('mobile.tournaments.shareFailed', "Couldn't create the image"), String((e as Error)?.message ?? e));
      } finally {
        if (!cancelled) setSharing(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onExport is dev only and must not restart a capture
  }, [sharing]);

  const title = t('mobile.wrapped.title', 'Your {year} Wrapped', { year: data.year });

  const motionOf = (i: number) => {
    if (reduced || still !== undefined) return 'done';
    if (i === index || i === from) return 'play';
    return i < index ? 'done' : 'wait';
  };

  // White buttons on indigo, navy on the bright colors. Both are drawn and cross-fade with the slide.
  const chrome = (tone: Band) => {
    const active = tone.text === band.text;
    const shown = bands.map((b) => (b.text === tone.text ? 1 : 0));
    return (
      <Animated.View
        key={tone.text}
        style={[StyleSheet.absoluteFill, { opacity: position.interpolate({ inputRange: bands.map((_, i) => i), outputRange: shown }) }]}
        pointerEvents={active ? 'box-none' : 'none'}
        accessibilityElementsHidden={!active}
        importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
        <View style={[styles.header, { top: insets.top + space.md }]} pointerEvents="box-none">
          <View style={styles.bars} accessible accessibilityLabel={t('mobile.wrapped.progress', 'Slide {n} of {total}', { n: index + 1, total: slides.length })}>
            {slides.map((s, i) => (
              <View key={s.key} style={[styles.bar, { backgroundColor: tone.text + '40' }]}>
                <Animated.View style={[styles.barFill, { backgroundColor: tone.text, transform: [{ scaleX: i < index || (still !== undefined && i === index) ? 1 : i > index ? 0 : progress }] }]} />
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close', 'Close')} onPress={onClose} hitSlop={space.sm} style={({ pressed }) => [styles.close, { opacity: pressed ? opacity.pressed : 1 }]}>
            <Icon name="x" size={size.icon.lg} color={tone.text} />
          </Pressable>
        </View>
        <View style={[styles.footer, { bottom: insets.bottom + space.md }]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            disabled={sharing}
            onPress={() => {
              haptics.tap();
              setSharing(true);
            }}
            style={({ pressed }) => [styles.share, { backgroundColor: tone.button, opacity: pressed || sharing ? opacity.pressed : 1 }]}>
            <Icon name="share" size={size.icon.sm} color={tone.onButton} />
            <T as="strong" color={tone.onButton}>
              {last ? t('mobile.wrapped.shareAll', 'Share my {year}', { year: data.year }) : t('mobile.tournaments.shareAction', 'Share')}
            </T>
          </Pressable>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={[styles.fill, { backgroundColor: band.fill }]}>
      {/* A screen option, because iOS takes the status bar color from the screen on top, not from <StatusBar>. */}
      <Stack.Screen options={{ statusBarStyle: capture || band.text === '#FFFFFF' ? 'light' : 'dark' }} />
      <View style={StyleSheet.absoluteFill}>
        {slides.map((s, i) =>
          // Each background fades in over the one before it.
          i === index || Math.abs(i - from) <= 2 ? (
            <Animated.View key={s.key} style={[StyleSheet.absoluteFill, { opacity: i === 0 ? 1 : position.interpolate({ inputRange: [i - 1, i], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
              <BackdropView band={bands[i]} backdrop={s.backdrop} width={window.width} height={window.height} />
            </Animated.View>
          ) : null,
        )}
        {slides.map(({ key, Content }, i) =>
          i === index || Math.abs(i - from) <= 1 ? (
            <MotionContext.Provider key={key} value={motionOf(i)}>
              <Animated.View
                accessibilityElementsHidden={i !== index}
                importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
                style={[
                  styles.content,
                  { top, bottom, width },
                  {
                    opacity: position.interpolate({ inputRange: [i - 0.6, i, i + 0.6], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                    transform: [{ translateX: position.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [DRIFT, 0, -DRIFT], extrapolate: 'clamp' }) }],
                  },
                ]}>
                <SurfaceContext.Provider value={bands[i]}>
                  <View style={{ width: width / fit, height: height / fit, transformOrigin: 'top left', transform: [{ scale: fit }] }}>
                    <Content data={data} name={name} band={bands[i]} width={width / fit} height={height / fit} />
                  </View>
                </SurfaceContext.Provider>
              </Animated.View>
            </MotionContext.Provider>
          ) : null,
        )}
      </View>

      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={t('mobile.wrapped.next', 'Next')}
        onPressIn={() => {
          pressedAt.current = Date.now();
          setHeld(true);
        }}
        onPressOut={() => setHeld(false)}
        onPress={(e) => {
          if (Date.now() - pressedAt.current > HOLD_MS) return;
          haptics.tap();
          go(e.nativeEvent.pageX < window.width * 0.3 ? -1 : 1);
        }}
      />

      {chrome(BANDS.indigo)}
      {chrome(BANDS.green)}

      {sharing ? (
        <View pointerEvents="none" style={styles.offscreen} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ShareCard ref={card} slide={slides[index]} data={data} name={name} />
        </View>
      ) : null}

      {capture ? <TournamentPreview uri={capture.startsWith('file://') ? capture : 'file://' + capture} title={title} onClose={() => setCapture(null)} /> : null}
    </View>
  );
}

/** One finished slide with the logo and web address, without the story's bars and buttons. */
function ShareCard({ ref, slide: { key, Content, band: color, backdrop }, data, name }: { ref: Ref<ComponentRef<typeof View>>; slide: Slide; data: Wrapped; name: string | null }) {
  const band: Band = BANDS[color];
  const width = CARD.width - 2 * space.xxl;
  // The intro has the logo in its own layout.
  const logo = key !== 'intro';
  const top = logo ? CARD.top : space.xxxl;
  return (
    <View ref={ref} collapsable={false} style={{ width: CARD.width, height: CARD.height, backgroundColor: band.fill }}>
      <BackdropView band={band} backdrop={backdrop} width={CARD.width} height={CARD.height} />
      {logo ? (
        <View style={[styles.shareLogo, { width }]}>
          <Wordmark color={band.text} />
        </View>
      ) : null}
      <View style={[styles.content, { top, bottom: CARD.bottom, width }]}>
        <MotionContext.Provider value="done">
          <SurfaceContext.Provider value={band}>
            <Content data={data} name={name} band={band} width={width} height={CARD.height - top - CARD.bottom} />
          </SurfaceContext.Provider>
        </MotionContext.Provider>
      </View>
      <T as="strong" color={band.text} style={[styles.url, { width }]}>
        trainingcourt.app
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { position: 'absolute', alignSelf: 'center' },
  offscreen: { position: 'absolute', left: -(CARD.width + 100), top: 0 },
  shareLogo: { position: 'absolute', alignSelf: 'center', top: space.xxl },
  url: { position: 'absolute', alignSelf: 'center', textAlign: 'center', bottom: space.xl },
  header: { position: 'absolute', left: space.lg, right: space.lg },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4, transformOrigin: 'left' },
  close: { alignSelf: 'flex-end', width: size.control.md, height: size.control.md, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  share: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: size.control.lg, paddingHorizontal: space.xxl, borderRadius: radius.pill },
});
