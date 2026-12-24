import { buildBattleLogReplay, collectReplayCardEvidence, knownReplayCards, REPLAY_ACTION_MS, replayAmbiguities, type BattleLog, type BattleLogReplay, type BattleLogTurn, type ReplayPrintingContext } from '@training-court/core';
import { useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { Card, ErrorState, GlassSurface, haptics, Icon, LoadingState, radius, size, space, Text, useTheme } from '@/ui';

import { useReplayCardImages } from './card-images';
import { FEED_BAR, FeedBar, FullLogSheet, ReplayFeed } from './replay-feed';
import { ReplayBoard } from './replay-board';
import { useReplaySettings, type ReplaySpeed } from './replay-settings';
import { TransportControls, TransportHostContext, type ReplayTransport } from './replay-transport';
import { actionTitle, ambiguityReason, certaintyLabel, diagnosticLabel, nextFrame, nextTurnFrame, prevTurnFrame, turnMarkers } from './replay-model';

const BUILD_DELAY = 350;
/** Height of the glass control surface at the bottom of the log page (capsule plus its margins). */
const SURFACE_H = 60;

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

/**
 * Native replay viewer (website Replay (Beta) tab): the reconstructed board for each action, with
 * play/pause, step, rewind / fast forward by turn, a scrubber and turn chips (controls sit above the board so they stay on screen), plus what happened and how sure the reconstruction is.
 */
export function ReplayViewer({ log, perspective, height }: { log: BattleLog; perspective: string; /** Feed layout: the height the board (75%) and the log feed (25%) share. */ height?: number }) {
  const state = useReplay(log, perspective);
  const settings = useReplaySettings();
  if (!state || !settings) return <LoadingState />;
  if ('error' in state) return <ErrorState message={state.error} />;
  if (!state.replay.frames.length) return <ErrorState message={t('battleLogs.replay.evidence.unparsed', 'This line could not be reconstructed.')} />;
  return <ReplayPlayer replay={state.replay} autoPlay={settings.autoPlay} defaultSpeed={settings.speed} feed={height ? { height, turns: log.sections } : undefined} printing={{ format: log.format, playedAt: log.date }} />;
}

export function ReplayPlayer({ replay, feed, printing, autoPlay = false, defaultSpeed = 1 }: {
  replay: BattleLogReplay;
  /** Start playing right away, and at which speed (Profile settings). Only read when the player opens. */
  autoPlay?: boolean;
  defaultSpeed?: ReplaySpeed;
  /** Board on top, the rolling log feed under it (log detail screen). */
  feed?: { height: number; turns: BattleLogTurn[] };
  /** The log's format and date, so name-only cards show a printing that was legal in that game. */
  printing?: ReplayPrintingContext;
}) {
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoPlay && replay.frames.length > 1);
  const [details, setDetails] = useState(false);
  const [width, setWidth] = useState<number>();
  const [speed, setSpeed] = useState<ReplaySpeed>(defaultSpeed);
  const [logOpen, setLogOpen] = useState(false);
  const count = replay.frames.length;
  const frame = replay.frames[Math.min(index, count - 1)];
  const markers = useMemo(() => turnMarkers(replay.frames), [replay.frames]);
  const cards = useReplayCardImages(useMemo(() => knownReplayCards(replay), [replay]), useMemo(() => collectReplayCardEvidence(replay), [replay]), printing);

  useEffect(() => {
    if (!playing) return;
    const next = nextFrame(index, count);
    if (next === null) return;
    const id = setTimeout(() => {
      setIndex(next);
      if (nextFrame(next, count) === null) setPlaying(false);
    }, REPLAY_ACTION_MS / speed);
    return () => clearTimeout(id);
  }, [playing, index, count, speed]);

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

  const transport: ReplayTransport = {
    index,
    count,
    playing,
    markers,
    perspective: replay.perspectivePlayer,
    phase: frame.turnTitle,
    action: title,
    speed,
    toggleSpeed: () => setSpeed((s) => (s === 1 ? 2 : 1)),
    rewind: () => {
      setPlaying(false);
      go(prevTurnFrame(markers, index));
    },
    previous: () => step(-1),
    togglePlay: () => {
      if (!playing && index >= count - 1) setIndex(0);
      setPlaying((p) => !p);
    },
    next: () => step(1),
    fastForward: () => {
      setPlaying(false);
      go(nextTurnFrame(markers, index, count));
    },
    seek: (i) => {
      setPlaying(false);
      go(i);
    },
  };

  // iOS 26: the log page draws the Apple Music style controls itself, as a glass surface at the bottom
  // of the page (not in the tab bar), so they leave with the log screen on every device, the Duo included.
  const inAccessory = useContext(TransportHostContext);

  const ambiguities = replayAmbiguities(frame);
  const assessment = frame.assessment;
  const currentMarker = [...markers].reverse().find((m) => m.frameIndex <= index);

  if (feed) {
    // Board on the top 75%, the log feed (with its "All turns" bar) on the bottom 25%. Swiping the feed scrubs the board.
    // The bottom control surface takes its own strip under the feed, so it never covers the carousel.
    const surfaceH = inAccessory ? SURFACE_H : 0;
    const controlsH = inAccessory ? 0 : size.control.md + space.sm;
    const avail = feed.height - surfaceH;
    const boardArea = Math.round(avail * 0.75);
    const feedH = Math.max(FEED_BAR, avail - boardArea - FEED_BAR);
    return (
      <View style={{ height: feed.height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {inAccessory ? null : <TransportControls transport={transport} variant="page" hideTimeline />}
        <View style={[styles.boardArea, { height: boardArea - controlsH }]}>
          <ReplayBoard board={frame.board} perspective={replay.perspectivePlayer} cards={cards} width={width} height={boardArea - controlsH} />
        </View>
        <FeedBar onExpand={() => setLogOpen(true)} />
        <ReplayFeed frames={replay.frames} index={index} perspective={replay.perspectivePlayer} height={feedH} onSeek={transport.seek} />
        {inAccessory ? (
          <View style={styles.surfaceWrap} testID="replay-controls-surface">
            <GlassSurface style={[styles.surface, { backgroundColor: colors.surfaceMuted }]}>
              <TransportControls transport={transport} variant="regular" />
            </GlassSurface>
          </View>
        ) : null}
        <FullLogSheet visible={logOpen} onClose={() => setLogOpen(false)} turns={feed.turns} me={replay.perspectivePlayer} />
      </View>
    );
  }

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* With the iOS accessory the phase and frame sit above its scrubber, so the page skips this row and the whole board fits above the tab bar. */}
      {inAccessory ? null : (
        <View style={styles.heading}>
          <Text variant="headline" numberOfLines={1} style={styles.flex}>
            {frame.turnTitle}
          </Text>
          <Text variant="footnote" tone="secondary" style={styles.tabular}>
            {t('battleLogs.replay.frame', 'Frame') + ' ' + (index + 1) + '/' + count}
          </Text>
        </View>
      )}

      {/* Transport controls sit above the board so they stay in the same place (and on screen) while its height changes.
          On iOS 26 they live in the tab bar's bottom accessory instead (published below), like a media mini player. */}
      {inAccessory ? null : <TransportControls transport={transport} variant="page" />}

      <ReplayBoard board={frame.board} perspective={replay.perspectivePlayer} cards={cards} width={width} />

      {/* With the iOS accessory, the current action and the turn chips live in the mini player (phase, action and frame above the scrubber),
          so no text sits under the board to be pushed below the tab bar. Elsewhere they stay under the board. */}
      {inAccessory ? null : (
        <>
      <Card style={styles.action}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('battleLogs.replay.actionDetails', 'Action details') + ': ' + title}
          accessibilityState={{ expanded: details }}
          onPress={() => setDetails((v) => !v)}
          style={styles.actionHead}>
          <View style={styles.flex}>
            <Text variant="overline" tone="secondary">
              {t('battleLogs.replay.currentAction', 'Current action')}
            </Text>
            <Text variant="subhead" weight="semibold">
              {title}
            </Text>
          </View>
          <Icon name={details ? 'chevron-up' : 'chevron-down'} size={size.icon.sm} color={colors.textTertiary} />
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
              style={[
                styles.chip,
                {
                  backgroundColor: on ? colors.accent : mine ? colors.rowWin : colors.surfaceMuted,
                },
              ]}>
              <Text
                variant="caption"
                weight="semibold"
                numberOfLines={1}
                style={{
                  color: on ? colors.onAccent : mine ? colors.rowWinText : colors.text,
                }}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  boardArea: { justifyContent: 'center' },
  surfaceWrap: { height: SURFACE_H, justifyContent: 'center', paddingTop: space.xs },
  surface: { flex: 1, borderRadius: radius.pill, overflow: 'hidden' },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xs,
  },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  action: { gap: 0, paddingVertical: space.xs, paddingHorizontal: space.md },
  actionHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  details: { gap: space.xxs, paddingTop: space.xs },
  evidence: { gap: space.xxs, paddingTop: space.sm },
  chips: { gap: space.xs, paddingVertical: 0 },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
});
