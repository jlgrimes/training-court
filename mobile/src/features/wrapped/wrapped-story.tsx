import type { Wrapped } from '@training-court/core';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type Ref } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, PanResponder, PixelRatio, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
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
/** A drag this far down closes the story. Speed counts as extra distance, so a quick flick needs less. */
const CLOSE_DISTANCE = 100;
const FLICK_MS = 150;
const CHROME_TOP = 64;
const CHROME_BOTTOM = 76;
/** A phone on its side: the X and Share move into the empty space beside the slide. */
const SHORT_WINDOW = 500;
const SHORT_CHROME_TOP = 32;
const SHORT_CHROME_BOTTOM = 12;
/** The shared picture is a 9:16 story (1080 x 1920) from every device, laid out at this size. */
/** The widest a slide is laid out before it is scaled up. */
const PHONE_WIDTH = 432;
const CARD = { width: 405, height: 720, top: 76, bottom: 60 };

/** Dev checks of screens a simulator can't show: lay the story out as if the window were this. */
export type Frame = { width: number; height: number; insets: { top: number; right: number; bottom: number; left: number } };

export type WrappedEvent = 'wrapped_opened' | 'wrapped_finished' | 'wrapped_saved' | 'wrapped_shared';
type Props = { onEvent?: (event: WrappedEvent) => void; data: Wrapped; name: string | null; onClose: () => void; /** Dev screenshots: open on this slide, finished and paused. */ still?: number; /** Dev export run: share right away and hand over the picture. */ onExport?: (uri: string) => void; frame?: Frame };

/**
 * Full-screen story: tap right or left to move, hold to pause, share any slide as a picture.
 * Swipe down anywhere, tap past the last slide or use the X to close it.
 */
export function WrappedStory({ data, name, onClose, still, onExport, frame, onEvent }: Props) {
  const slides = useMemo(() => wrappedSlides(data), [data]);
  // `from` is the slide on its way out, and the center of what's mounted until this one has settled.
  const [{ index, from }, setAt] = useState(() => {
    const start = Math.min(still ?? 0, slides.length - 1);
    return { index: start, from: start };
  });
  const [held, setHeld] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [reader, setReader] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [capture, setCapture] = useState<string | null>(null);
  // One timer per slide. A shared one would still belong to the last slide for a moment after each move.
  const [progress] = useState(() => slides.map(() => new Animated.Value(0)));
  // Slides, backgrounds and buttons all follow this one value, so quick taps continue from wherever it is.
  const [position] = useState(() => new Animated.Value(index));
  /** How far down the story has been dragged, in points. */
  const [drag] = useState(() => new Animated.Value(0));
  const closing = useRef(false);
  /** How much of a slide had played when it was last paused. */
  const elapsed = useRef({ index: 0, part: 0 });
  const pressedAt = useRef(0);
  const card = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const safeArea = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const insets = frame?.insets ?? safeArea;
  const window = frame ?? screen;
  const short = window.height < SHORT_WINDOW && window.width > window.height;

  const last = index === slides.length - 1;
  // Opened and finished count once per visit, however often someone goes back and forth.
  const sent = useRef(new Set<WrappedEvent>());
  useEffect(() => {
    for (const event of last ? (['wrapped_opened', 'wrapped_finished'] as const) : (['wrapped_opened'] as const)) {
      if (sent.current.has(event)) continue;
      sent.current.add(event);
      onEvent?.(event);
    }
  }, [last, onEvent]);
  const paused = still !== undefined || held || dragging || reader || sharing || !!capture;
  const bands = slides.map((s): Band => BANDS[s.band]);
  const band = bands[index];
  // Stay clear of all four edges: a folded iPhone Duo has its camera and clock down the right side.
  const top = insets.top + (short ? SHORT_CHROME_TOP : CHROME_TOP);
  const bottom = insets.bottom + (short ? SHORT_CHROME_BOTTOM : CHROME_BOTTOM);
  const height = window.height - top - bottom;
  const room = window.width - insets.left - insets.right - 2 * space.xxl;
  // Slides are designed for a phone. Shorter screens show that layout smaller instead of squeezing it,
  // and big ones (iPad, unfolded iPhone Duo) show it larger.
  const fit = Math.min(Math.max(1, Math.min(1.35, room / PHONE_WIDTH)), height / (CARD.height - CARD.top - CARD.bottom));
  const width = Math.min(room, PHONE_WIDTH * fit);
  const left = insets.left + space.xxl + (room - width) / 2;

  // Once only: closing twice would also leave the screen underneath.
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    onClose();
  }, [onClose]);

  /** Where and when the finger landed. PanResponder's own distance only starts once it takes over, which on a slow phone can be the end of the swipe. */
  const landed = useRef({ y: 0, time: 0 });
  const slideAway = useCallback(() => {
    Animated.timing(drag, { toValue: window.height, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(close);
  }, [close, drag, window.height]);
  const swipe = useMemo(() => {
    const settle = () => {
      setDragging(false);
      Animated.spring(drag, { toValue: 0, bounciness: 0, speed: 18, useNativeDriver: true }).start();
    };
    // eslint-disable-next-line react-hooks/refs -- these are touch handlers, never called while rendering
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => {
        if (e.nativeEvent.touches.length <= 1) landed.current = { y: e.nativeEvent.pageY, time: e.nativeEvent.timestamp };
        return false;
      },
      // Capture, so a swipe that starts on a button or a card counts too.
      onMoveShouldSetPanResponderCapture: (_e, g) => !closing.current && g.numberActiveTouches === 1 && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => setDragging(true),
      onPanResponderMove: (e) => drag.setValue(Math.max(0, e.nativeEvent.pageY - landed.current.y)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (e) => {
        const distance = e.nativeEvent.pageY - landed.current.y;
        const speed = distance / Math.max(1, e.nativeEvent.timestamp - landed.current.time);
        if (distance + speed * FLICK_MS < CLOSE_DISTANCE) return settle();
        slideAway();
      },
      onPanResponderTerminate: settle,
    });
  }, [drag, slideAway]);

  const show = useCallback((next: number, current: number) => {
    elapsed.current = { index: next, part: 0 };
    progress[next].setValue(0);
    if (next !== current) setAt({ index: next, from: current });
  }, [progress]);
  const go = (step: number) => (index + step >= slides.length ? close() : show(Math.max(0, index + step), index));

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
    const played = elapsed.current.index === index ? elapsed.current.part : 0;
    const animation = Animated.timing(progress[index], { toValue: 1, duration: SLIDE_MS * (1 - played), easing: Easing.linear, useNativeDriver: true });
    animation.start(({ finished }) => {
      if (finished && !last) show(index + 1, index);
    });
    return () => {
      // The answer can arrive after the story has moved on, so it only counts for its own slide.
      progress[index].stopAnimation((part) => {
        if (elapsed.current.index === index) elapsed.current = { index, part };
      });
    };
  }, [paused, index, last, progress, show]);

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
        <View style={[styles.header, { top: insets.top + space.md, left: insets.left + space.lg, right: insets.right + space.lg }]} pointerEvents="box-none">
          <View style={styles.bars} accessible accessibilityLabel={t('mobile.wrapped.progress', 'Slide {n} of {total}', { n: index + 1, total: slides.length })}>
            {slides.map((s, i) => (
              <View key={s.key} testID={`bar-${i < index ? 'full' : i === index ? 'now' : 'empty'}`} style={[styles.bar, { backgroundColor: tone.text + '40' }]}>
                {/* Finished bars are separate, plain views: an animated one can keep its last width on screen. */}
                {i < index || (still !== undefined && i === index) ? <View key="full" style={[styles.barFill, { backgroundColor: tone.text }]} /> : null}
                {i === index && still === undefined ? <Animated.View key="now" style={[styles.barFill, { backgroundColor: tone.text, transform: [{ scaleX: progress[i] }] }]} /> : null}
              </View>
            ))}
          </View>
          <Pressable testID="story-close" accessibilityRole="button" accessibilityLabel={t('common.close', 'Close')} onPress={close} hitSlop={space.sm} style={({ pressed }) => [styles.close, { opacity: pressed ? opacity.pressed : 1 }]}>
            <Icon name="x" size={size.icon.lg} color={tone.text} />
          </Pressable>
        </View>
        <View style={[styles.footer, { bottom: insets.bottom + space.md, left: insets.left, right: insets.right }, short && styles.footerShort]} pointerEvents="box-none">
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
              {last && !short ? t('mobile.wrapped.shareAll', 'Share my {year}', { year: data.year }) : t('mobile.tournaments.shareAction', 'Share')}
            </T>
          </Pressable>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.fill} onAccessibilityEscape={close}>
      {/* A screen option, because iOS takes the status bar color from the screen on top, not from <StatusBar>. */}
      <Stack.Screen options={{ statusBarStyle: capture || band.text === '#FFFFFF' ? 'light' : 'dark' }} />
      {/* The app behind the story brightens as the story is dragged away. */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', opacity: drag.interpolate({ inputRange: [0, window.height], outputRange: [0.6, 0], extrapolate: 'clamp' }) }]} />
      <Animated.View
        {...swipe.panHandlers}
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: band.fill, overflow: 'hidden', borderCurve: 'continuous', borderRadius: dragging ? 40 : 0 },
          { transform: [{ translateY: drag }, { scale: drag.interpolate({ inputRange: [0, window.height], outputRange: [1, 0.86], extrapolate: 'clamp' }) }] },
        ]}>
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
                  { top, bottom, left, width },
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
        testID="story-tap"
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={last ? t('common.close', 'Close') : t('mobile.wrapped.next', 'Next')}
        onPressIn={() => {
          pressedAt.current = Date.now();
          setHeld(true);
        }}
        onPressOut={() => setHeld(false)}
        onPress={(e) => {
          // A busy phone can deliver a quick swipe as just down and up, which looks like a tap.
          if (e.nativeEvent.pageY - landed.current.y > CLOSE_DISTANCE / 2) return slideAway();
          if (Date.now() - pressedAt.current > HOLD_MS) return;
          haptics.tap();
          go(e.nativeEvent.pageX < window.width * 0.3 ? -1 : 1);
        }}
      />

      {chrome(BANDS.indigo)}
      {chrome(BANDS.green)}
      </Animated.View>

      {sharing ? (
        <View pointerEvents="none" style={styles.offscreen} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ShareCard ref={card} slide={slides[index]} data={data} name={name} />
        </View>
      ) : null}

      {capture ? <TournamentPreview uri={capture.startsWith('file://') ? capture : 'file://' + capture} title={title} onClose={() => setCapture(null)} onSaved={() => onEvent?.('wrapped_saved')} onShared={() => onEvent?.('wrapped_shared')} /> : null}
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
      <View style={[styles.content, { top, bottom: CARD.bottom, left: space.xxl, width }]}>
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
  content: { position: 'absolute' },
  offscreen: { position: 'absolute', left: -(CARD.width + 100), top: 0 },
  shareLogo: { position: 'absolute', alignSelf: 'center', top: space.xxl },
  url: { position: 'absolute', alignSelf: 'center', textAlign: 'center', bottom: space.xl },
  header: { position: 'absolute' },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4, transformOrigin: 'left' },
  close: { alignSelf: 'flex-end', width: size.control.md, height: size.control.md, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', alignItems: 'center' },
  footerShort: { alignItems: 'flex-end', paddingRight: space.lg },
  share: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: size.control.lg, paddingHorizontal: space.xxl, borderRadius: radius.pill },
});
