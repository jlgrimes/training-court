import { createContext, useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { t } from '@/i18n';
import { haptics, hitSlop, Icon, opacity, radius, size, space, Text, useTheme } from '@/ui';

import { frameAt, turnHeading, type turnMarkers } from './replay-model';

type Markers = ReturnType<typeof turnMarkers>;

/** Everything the transport controls need: the playback state (owned by ReplayPlayer) and its actions. */
export type ReplayTransport = {
  index: number;
  count: number;
  playing: boolean;
  markers: Markers;
  perspective: string;
  /** Current turn / phase ("Setup", "Turn 3 · …"), shown small above the accessory's scrubber. */
  phase: string;
  /** What just happened ("Oyauguru drew a card."), under the phase in the accessory. */
  action: string;
  /** Playback speed: 1x, or 2x (half the time per action). */
  speed: 1 | 2;
  toggleSpeed: () => void;
  rewind: () => void;
  previous: () => void;
  togglePlay: () => void;
  next: () => void;
  fastForward: () => void;
  seek: (i: number) => void;
};

/**
 * The replay transport published by the focused ReplayPlayer, for controls rendered outside the
 * page (the iOS 26 tab bar bottom accessory). iOS renders the accessory twice (regular and inline),
 * so the state lives here and in the player, never in the accessory component itself.
 */
let current: { owner: object; transport: ReplayTransport } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getTransport = () => current?.transport ?? null;
const getActive = () => current !== null;

export const replayTransport = {
  set(owner: object, transport: ReplayTransport) {
    current = { owner, transport };
    emit();
  },
  clear(owner: object) {
    if (current?.owner !== owner) return;
    current = null;
    emit();
  },
};
export const useReplayTransport = () => useSyncExternalStore(subscribe, getTransport, getTransport);
/** Only changes when a player starts or stops publishing, so the tab bar doesn't re-render per frame. */
export const useReplayTransportActive = () => useSyncExternalStore(subscribe, getActive, getActive);

/** UITabBarController.bottomAccessory exists from iOS 26. */
export const bottomAccessorySupported = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;
/** The log page's bottom control surface (Apple Music style controls, turn on the right): iOS 26 and Android. */
export const bottomSurfaceSupported = bottomAccessorySupported || Platform.OS === 'android';

/** True when an ancestor (the iOS tab bar) shows the transport, so the page leaves its own controls out. */
export const TransportHostContext = createContext(false);

/** page: in-page controls above the board; regular / inline: the iOS bottom accessory's two layouts. */
export type TransportVariant = 'page' | 'regular' | 'inline';

function ControlButton({
  sf,
  md,
  label,
  hint,
  onPress,
  disabled,
  primary,
  variant,
}: {
  sf: Parameters<typeof Icon>[0]['sf'];
  md: Parameters<typeof Icon>[0]['md'];
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  variant: TransportVariant;
}) {
  const { colors } = useTheme();
  const page = variant === 'page';
  // In the accessory the glass capsule is the background, so buttons are bare icons like a media mini player.
  const background = page ? (primary ? colors.buttonPrimary : colors.surfaceMuted) : 'transparent';
  const color = page && primary ? colors.onButtonPrimary : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={hitSlop.sm}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [
        page ? styles.control : styles.compactControl,
        {
          backgroundColor: background,
          opacity: disabled ? opacity.disabled : pressed ? opacity.pressed : 1,
        },
      ]}>
      <Icon sf={sf} md={md} size={primary ? size.icon.lg : page ? size.icon.md : size.icon.sm + 2} color={color} />
    </Pressable>
  );
}

/** Scrubber: drag or tap anywhere along it; turn starts are tick marks (yours in green). */
export function Timeline({
  index,
  count,
  markers,
  perspective,
  onChange,
  compact,
  height: fixedHeight,
}: {
  index: number;
  count: number;
  markers: Markers;
  perspective: string;
  onChange: (i: number) => void;
  compact?: boolean;
  /** Touch height override (the accessory's scrubber shares its height with the phase label). */
  height?: number;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(1, count - 1);
  const height = fixedHeight ?? (compact ? size.control.sm : size.control.md);
  const thumb = compact ? 14 : THUMB;
  const track = compact ? 4 : 6;
  const seek = (e: GestureResponderEvent) => onChange(frameAt(e.nativeEvent.locationX, width, count));
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('battleLogs.replay.timeline', 'Replay timeline')}
      accessibilityValue={{ min: 1, max: count, now: index + 1 }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.max(0, Math.min(count - 1, index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={seek}
      onResponderMove={seek}
      style={[styles.timeline, { height, marginHorizontal: thumb / 2 }, compact && styles.flex]}>
      <View
        pointerEvents="none"
        style={[
          {
            height: track,
            borderRadius: track / 2,
            overflow: 'hidden',
            backgroundColor: colors.surfaceMuted,
          },
        ]}>
        <View
          style={{
            height: track,
            width: (index / max) * 100 + '%',
            backgroundColor: colors.accent,
          }}
        />
      </View>
      {markers.map((m) => (
        <View
          key={m.sectionIndex}
          pointerEvents="none"
          style={[
            styles.tick,
            {
              top: height / 2 - (compact ? 3 : 4),
              height: compact ? 6 : 8,
              left: (m.frameIndex / max) * 100 + '%',
              backgroundColor: m.player === perspective ? colors.win : colors.textTertiary,
            },
          ]}
        />
      ))}
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            width: thumb,
            height: thumb,
            borderRadius: thumb / 2,
            borderWidth: compact ? 2 : 3,
            marginLeft: -thumb / 2,
            top: (height - thumb) / 2,
            left: (index / max) * 100 + '%',
            backgroundColor: colors.background,
            borderColor: colors.accent,
          },
        ]}
      />
    </View>
  );
}

/** 1x / 2x playback speed toggle. */
function SpeedButton({ speed, onPress, variant }: { speed: 1 | 2; onPress: () => void; variant: TransportVariant }) {
  const { colors } = useTheme();
  const page = variant === 'page';
  const fast = speed === 2;
  return (
    <Pressable
      testID="replay-speed"
      accessibilityRole="button"
      accessibilityLabel={t('mobile.replay.speed', 'Playback speed')}
      accessibilityValue={{ text: speed + 'x' }}
      hitSlop={hitSlop.sm}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [
        page ? styles.control : styles.compactControl,
        { backgroundColor: fast ? colors.accentSoft : page ? colors.surfaceMuted : 'transparent', opacity: pressed ? opacity.pressed : 1 },
      ]}>
      <Text variant="footnote" weight="bold" style={[styles.tabular, { color: fast ? colors.accent : colors.text }]}>
        {speed + 'x'}
      </Text>
    </Pressable>
  );
}

/**
 * page: rewind, previous, play/pause, next, fast forward, scrubber.
 * iOS accessory: rewind, play/pause, fast forward (turn jumps) and the speed toggle, nothing else (the Apple Music mini player); single-frame steps live only on the page.
 */
export function TransportControls({ transport: tr, variant, hideTimeline }: { transport: ReplayTransport; variant: TransportVariant; /** The log feed scrubs instead (log detail screen). */ hideTimeline?: boolean }) {
  const atStart = tr.index === 0;
  const atEnd = tr.index >= tr.count - 1;
  const rewind = (
    <ControlButton
      variant={variant}
      sf="backward.end.fill"
      md="skip_previous"
      label={t('mobile.replay.rewind', 'Rewind')}
      hint={t('mobile.replay.rewindHint', 'Jump to the start of this turn, or the previous one')}
      disabled={atStart}
      onPress={tr.rewind}
    />
  );
  const previous = <ControlButton variant={variant} sf="backward.frame.fill" md="chevron_left" label={t('battleLogs.replay.previous', 'Previous')} disabled={atStart} onPress={tr.previous} />;
  const play = (
    <ControlButton
      variant={variant}
      primary
      sf={tr.playing ? 'pause.fill' : 'play.fill'}
      md={tr.playing ? 'pause' : 'play_arrow'}
      label={tr.playing ? t('battleLogs.replay.pause', 'Pause') : t('battleLogs.replay.play', 'Play')}
      onPress={tr.togglePlay}
    />
  );
  const next = <ControlButton variant={variant} sf="forward.frame.fill" md="chevron_right" label={t('battleLogs.replay.next', 'Next')} disabled={atEnd} onPress={tr.next} />;
  const fastForward = (
    <ControlButton
      variant={variant}
      sf="forward.end.fill"
      md="skip_next"
      label={t('mobile.replay.fastForward', 'Fast forward')}
      hint={t('mobile.replay.fastForwardHint', 'Jump to the start of the next turn')}
      disabled={atEnd}
      onPress={tr.fastForward}
    />
  );
  const speed = <SpeedButton speed={tr.speed} onPress={tr.toggleSpeed} variant={variant} />;
  const timeline = <Timeline index={tr.index} count={tr.count} markers={tr.markers} perspective={tr.perspective} onChange={tr.seek} compact={variant !== 'page'} />;

  if (variant === 'page') {
    return (
      <>
        <View style={styles.pageControls}>
          {rewind}
          {previous}
          {play}
          {next}
          {fastForward}
          {speed}
        </View>
        {hideTimeline ? null : timeline}
      </>
    );
  }
  // iOS accessory, like the Apple Music mini player: the controls grouped on the left (turn jumps, play, speed) and the turn
  // on the right ("Turn 1", whose turn under it). No scrubber: the log feed under the board scrubs. Inline (beside the minimized tab bar) is just the controls.
  // Turn number: how many turns (not setup) have started by this frame.
  const turnNumber = tr.markers.filter((m) => m.frameIndex <= tr.index && m.turnTitle.toLowerCase() !== 'setup').length;
  const heading = turnHeading(tr.phase, turnNumber);
  return (
    <View style={styles.accessory}>
      <View style={styles.controlGroup}>
        {rewind}
        {play}
        {fastForward}
        {speed}
      </View>
      {variant === 'inline' ? null : (
        <View style={styles.turn} accessible accessibilityLabel={heading.player ? heading.title + ', ' + heading.player : heading.title}>
          <Text variant="subhead" weight="semibold" numberOfLines={1}>
            {heading.title}
          </Text>
          {heading.player ? (
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {heading.player}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const THUMB = 18;
const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  pageControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.sm,
  },
  control: {
    width: size.control.md,
    height: size.control.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactControl: {
    width: size.control.sm,
    height: size.control.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessory: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  controlGroup: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  turn: { flex: 1, alignItems: 'flex-end' },
  timeline: { justifyContent: 'center' },
  tick: { position: 'absolute', width: 2, marginLeft: -1, borderRadius: 1 },
  thumb: { position: 'absolute' },
});
