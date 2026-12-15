import { buildBattleLogReplay, type BattleLog, type BattleLogReplay } from '@training-court/core';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { t } from '@/i18n';
import { Card, ErrorState, haptics, hitSlop, Icon, LoadingState, opacity, radius, size, space, Text, useTheme } from '@/ui';

import { useReplayCardImages } from './card-images';
import { ReplayBoard } from './replay-board';
import { actionTitle, ambiguityReason, certaintyLabel, diagnosticLabel, frameAmbiguities, frameAt, knownCards, nextFrame, PLAY_INTERVAL, turnMarkers } from './replay-model';

const BUILD_DELAY = 350;

/** Reconstructions already built this session (by log id + text), so reopening a log is instant. */
const cache = new Map<string, BattleLogReplay>();
const cacheKey = (log: BattleLog, perspective: string) => log.id + '|' + perspective + '|' + (log.sourceText?.length ?? 0) + '|' + log.sections.length;

/**
 * Build the replay off the first frame: the reconstruction search can take a moment on long logs,
 * so the screen (and its push animation) renders first and the board appears when it's ready.
 */
export function useReplay(log: BattleLog, perspective: string) {
  const key = cacheKey(log, perspective);
  const hit = cache.get(key);
  const [state, setState] = useState<{ key: string; replay: BattleLogReplay } | { key: string; error: string } | null>(null);
  useEffect(() => {
    if (cache.has(key)) return;
    // Let the screen draw (and the push animation start) before the synchronous reconstruction runs.
    const id = setTimeout(() => {
      try {
        const replay = buildBattleLogReplay(log, perspective);
        cache.set(key, replay);
        setState({ key, replay });
      } catch (e) {
        setState({ key, error: e instanceof Error ? e.message : String(e) });
      }
    }, BUILD_DELAY);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (hit) return { key, replay: hit };
  return state && state.key === key ? state : null;
}

function ControlButton({ sf, md, label, onPress, disabled, primary }: { sf: Parameters<typeof Icon>[0]['sf']; md: Parameters<typeof Icon>[0]['md']; label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={hitSlop.sm}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.control,
        primary ? { backgroundColor: colors.buttonPrimary } : { backgroundColor: colors.surfaceMuted },
        { opacity: disabled ? opacity.disabled : pressed ? opacity.pressed : 1 },
      ]}>
      <Icon sf={sf} md={md} size={primary ? size.icon.lg : size.icon.md} color={primary ? colors.onButtonPrimary : colors.text} />
    </Pressable>
  );
}

/** Scrubber: drag or tap anywhere along it; turn starts are tick marks (yours in green). */
function Timeline({ index, count, markers, perspective, onChange }: { index: number; count: number; markers: ReturnType<typeof turnMarkers>; perspective: string; onChange: (i: number) => void }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(1, count - 1);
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
      style={styles.timeline}>
      <View pointerEvents="none" style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.fill, { width: (index / max) * 100 + '%', backgroundColor: colors.accent }]} />
      </View>
      {markers.map((m) => (
        <View
          key={m.sectionIndex}
          pointerEvents="none"
          style={[styles.tick, { left: (m.frameIndex / max) * 100 + '%', backgroundColor: m.player === perspective ? colors.win : colors.textTertiary }]}
        />
      ))}
      <View pointerEvents="none" style={[styles.thumb, { left: (index / max) * 100 + '%', backgroundColor: colors.background, borderColor: colors.accent }]} />
    </View>
  );
}

/**
 * Native replay viewer (website Replay (Beta) tab): the reconstructed board for each action, with
 * play/pause, step, a scrubber and turn chips, plus what happened and how sure the reconstruction is.
 */
export function ReplayViewer({ log, perspective }: { log: BattleLog; perspective: string }) {
  const state = useReplay(log, perspective);
  if (!state) return <LoadingState />;
  if ('error' in state) return <ErrorState message={state.error} />;
  if (!state.replay.frames.length) return <ErrorState message={t('battleLogs.replay.evidence.unparsed', 'This line could not be reconstructed.')} />;
  return <ReplayPlayer replay={state.replay} />;
}

export function ReplayPlayer({ replay }: { replay: BattleLogReplay }) {
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [details, setDetails] = useState(false);
  const [width, setWidth] = useState<number>();
  const count = replay.frames.length;
  const frame = replay.frames[Math.min(index, count - 1)];
  const markers = useMemo(() => turnMarkers(replay.frames), [replay.frames]);
  const cards = useReplayCardImages(useMemo(() => knownCards(replay), [replay]));

  useEffect(() => {
    if (!playing) return;
    const next = nextFrame(index, count);
    if (next === null) return;
    const id = setTimeout(() => {
      setIndex(next);
      if (nextFrame(next, count) === null) setPlaying(false);
    }, PLAY_INTERVAL);
    return () => clearTimeout(id);
  }, [playing, index, count]);

  const go = (i: number) => {
    const next = Math.max(0, Math.min(count - 1, i));
    if (next !== index) setIndex(next);
  };
  const step = (delta: number) => {
    setPlaying(false);
    go(index + delta);
  };
  const title = actionTitle(frame);
  // Announce each action to screen readers while playing.
  useEffect(() => {
    if (playing) AccessibilityInfo.announceForAccessibility?.(title);
  }, [playing, title]);

  const ambiguities = frameAmbiguities(frame);
  const assessment = frame.assessment;
  const currentMarker = [...markers].reverse().find((m) => m.frameIndex <= index);

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.heading}>
        <Text variant="headline" numberOfLines={1} style={styles.flex}>
          {frame.turnTitle}
        </Text>
        <Text variant="footnote" tone="secondary" style={styles.tabular}>
          {t('battleLogs.replay.frame', 'Frame') + ' ' + (index + 1) + '/' + count}
        </Text>
      </View>

      <ReplayBoard board={frame.board} perspective={replay.perspectivePlayer} cards={cards} width={width} />

      <Card style={styles.action}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('battleLogs.replay.actionDetails', 'Action details') + ': ' + title} accessibilityState={{ expanded: details }} onPress={() => setDetails((v) => !v)} style={styles.actionHead}>
          <View style={styles.flex}>
            <Text variant="overline" tone="secondary">
              {t('battleLogs.replay.currentAction', 'Current action')}
            </Text>
            <Text variant="subhead" weight="semibold">
              {title}
            </Text>
          </View>
          <Icon sf={details ? 'chevron.up' : 'chevron.down'} md={details ? 'expand_less' : 'expand_more'} size={size.icon.sm} color={colors.textTertiary} />
        </Pressable>
        {ambiguities.length ? (
          <Text variant="caption" weight="semibold" style={{ color: colors.rowTieTextStrong }}>
            {t('battleLogs.replay.evidence.possibleBoard', 'Multiple possible boards')}
          </Text>
        ) : null}
        {details ? (
          <View style={styles.details}>
            {frame.event.details.map((d, i) => (
              <Text key={i} variant="footnote" tone="secondary">
                {d}
              </Text>
            ))}
            {assessment ? (
              <View style={styles.evidence}>
                <Text variant="footnote" weight="semibold">
                  {t('battleLogs.replay.evidence.title', 'Reconstruction evidence')}
                </Text>
                <Text variant="footnote" tone="secondary">
                  {certaintyLabel(assessment.certainty)}
                </Text>
                {assessment.possibleBoardCount > 1 ? (
                  <Text variant="footnote" style={{ color: colors.rowTieTextStrong }}>
                    {t('battleLogs.replay.evidence.representative', 'Multiple boards are possible. Individual copy placements may differ.')}
                  </Text>
                ) : null}
                {ambiguities.map((d) => (
                  <Text key={d.id} variant="caption" tone="secondary">
                    {ambiguityReason(d) + ' ' + t('battleLogs.replay.frame', 'Frame') + ' ' + (d.frameIndex + 1) + ': ' + d.source.raw}
                  </Text>
                ))}
                {assessment.diagnostics.map((d, i) => (
                  <Text key={d.code + i} variant="caption" tone="secondary">
                    {diagnosticLabel(d.code) + (d.source ? ' — ' + (d.source.lineNumber ? t('battleLogs.replay.evidence.line', 'Line') + ' ' + d.source.lineNumber + ': ' : '') + d.source.raw : '')}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </Card>

      <View style={styles.controls}>
        <ControlButton sf="backward.end.fill" md="first_page" label={t('battleLogs.replay.start', 'Start')} disabled={index === 0} onPress={() => step(-count)} />
        <ControlButton sf="backward.frame.fill" md="chevron_left" label={t('battleLogs.replay.previous', 'Previous')} disabled={index === 0} onPress={() => step(-1)} />
        <ControlButton
          primary
          sf={playing ? 'pause.fill' : 'play.fill'}
          md={playing ? 'pause' : 'play_arrow'}
          label={playing ? t('battleLogs.replay.pause', 'Pause') : t('battleLogs.replay.play', 'Play')}
          onPress={() => {
            if (!playing && index >= count - 1) setIndex(0);
            setPlaying((p) => !p);
          }}
        />
        <ControlButton sf="forward.frame.fill" md="chevron_right" label={t('battleLogs.replay.next', 'Next')} disabled={index >= count - 1} onPress={() => step(1)} />
        <ControlButton sf="forward.end.fill" md="last_page" label={t('battleLogs.replay.end', 'End')} disabled={index >= count - 1} onPress={() => step(count)} />
      </View>

      <Timeline index={index} count={count} markers={markers} perspective={replay.perspectivePlayer} onChange={(i) => { setPlaying(false); go(i); }} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {markers.map((m) => {
          const on = currentMarker?.sectionIndex === m.sectionIndex;
          const mine = m.player === replay.perspectivePlayer;
          return (
            <Pressable
              key={m.sectionIndex}
              testID={'replay-turn-' + m.sectionIndex}
              accessibilityRole="button"
              accessibilityLabel={m.turnTitle}
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptics.tap();
                setPlaying(false);
                go(m.frameIndex);
              }}
              style={[styles.chip, { backgroundColor: on ? colors.accent : mine ? colors.rowWin : colors.surfaceMuted }]}>
              <Text variant="caption" weight="semibold" numberOfLines={1} style={{ color: on ? colors.onAccent : mine ? colors.rowWinText : colors.text }}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const THUMB = 18;
const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  action: { gap: space.xs },
  actionHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  details: { gap: space.xxs, paddingTop: space.xs },
  evidence: { gap: space.xxs, paddingTop: space.sm },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.md, paddingTop: space.xs },
  control: { width: size.control.md, height: size.control.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  timeline: { height: size.control.md, justifyContent: 'center', marginHorizontal: THUMB / 2 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  tick: { position: 'absolute', top: 8, width: 2, height: 8, marginLeft: -1, borderRadius: 1 },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3, marginLeft: -THUMB / 2, top: (size.control.md - THUMB) / 2 },
  chips: { gap: space.xs, paddingVertical: space.xxs },
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
});
