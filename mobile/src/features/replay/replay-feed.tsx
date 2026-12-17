import type { BattleLogTurn, ReplayFrame } from '@training-court/core';
import { samePtcglUsername } from '@training-court/core';
import { memo, useCallback, useEffect, useRef } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TurnTimeline } from '@/features/logs/turn-timeline';
import { t } from '@/i18n';
import { haptics, hitSlop, Icon, layout, opacity, radius, size, space, Text, useTheme } from '@/ui';

import { actionTitle } from './replay-model';

/** One carousel row per replay frame (one logged action). Fixed height, so scrolling maps straight to a frame. */
export const FEED_ITEM = 60;
/** Height of the "All turns" bar above the carousel. */
export const FEED_BAR = 32;

const FeedRow = memo(function FeedRow({ frame, active, mine, neutral }: { frame: ReplayFrame; active: boolean; mine: boolean; neutral: boolean }) {
  const { colors } = useTheme();
  const title = actionTitle(frame);
  return (
    <View style={[styles.row, { opacity: active ? 1 : opacity.muted }]}>
      <View style={[styles.rowCard, active && { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.marker, { backgroundColor: neutral ? colors.tie : mine ? colors.accent : colors.textTertiary }]} />
        <View style={styles.rowText}>
          <Text variant="subhead" weight={active ? 'semibold' : undefined} numberOfLines={1}>
            {title}
          </Text>
        </View>
      </View>
    </View>
  );
});

/**
 * Rolling feed of the log under the board: one row per action, the current one centered. Swiping
 * it scrubs the replay (a light haptic on every row it passes); playback and the transport controls
 * scroll it to follow the board.
 */
export function ReplayFeed({ frames, index, perspective, height, onSeek }: { frames: ReplayFrame[]; index: number; perspective: string; height: number; onSeek: (i: number) => void }) {
  const list = useRef<FlatList<ReplayFrame>>(null);
  const user = useRef(false);
  const reported = useRef(index);
  const pad = Math.max(0, (height - FEED_ITEM) / 2);
  const count = frames.length;

  // Follow the replay when it moves on its own (play, step, scrubber), unless a finger is on the feed.
  useEffect(() => {
    if (user.current || reported.current === index) return;
    reported.current = index;
    list.current?.scrollToOffset({ offset: index * FEED_ITEM, animated: true });
  }, [index]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!user.current) return;
      const i = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.y / FEED_ITEM)));
      if (i === reported.current) return;
      reported.current = i;
      haptics.tap();
      onSeek(i);
    },
    [count, onSeek],
  );
  const settle = () => {
    user.current = false;
  };

  return (
    <FlatList
      ref={list}
      testID="replay-feed"
      accessibilityLabel={t('battleLogs.replay.logView', 'Log')}
      accessibilityValue={{ min: 1, max: count, now: index + 1 }}
      data={frames}
      keyExtractor={(f) => f.id}
      renderItem={({ item }) => <FeedRow frame={item} active={item.index === index} mine={samePtcglUsername(item.currentPlayer, perspective)} neutral={!item.currentPlayer} />}
      extraData={index}
      getItemLayout={(_, i) => ({ length: FEED_ITEM, offset: FEED_ITEM * i, index: i })}
      initialScrollIndex={index > 0 ? index : undefined}
      style={{ height }}
      contentContainerStyle={{ paddingVertical: pad }}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      showsVerticalScrollIndicator={false}
      snapToInterval={FEED_ITEM}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={onScroll}
      onScrollBeginDrag={() => {
        user.current = true;
      }}
      onScrollEndDrag={(e) => {
        // No momentum coming (a slow release): the drag's end is the end of the gesture.
        if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.y) < 0.05) settle();
      }}
      onMomentumScrollEnd={settle}
      windowSize={7}
      initialNumToRender={12}
      maxToRenderPerBatch={12}
    />
  );
}

/** The bar right above the feed: the button that opens the whole log. The turn itself is in the mini player. */
export function FeedBar({ onExpand }: { onExpand: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.bar}>
      <View style={styles.flex} />
      <Pressable
        testID="replay-feed-expand"
        accessibilityRole="button"
        accessibilityLabel={t('mobile.replay.allTurns', 'All turns')}
        hitSlop={hitSlop.sm}
        onPress={() => {
          haptics.tap();
          onExpand();
        }}
        style={({ pressed }) => [styles.expand, { backgroundColor: colors.surfaceMuted, opacity: pressed ? opacity.pressed : 1 }]}>
        <Text variant="caption" weight="semibold" tone="accent">
          {t('mobile.replay.allTurns', 'All turns')}
        </Text>
        <Icon sf="arrow.up.left.and.arrow.down.right" md="open_in_full" size={size.icon.xs} color={colors.accent} />
      </Pressable>
    </View>
  );
}

/** The traditional turn-by-turn log (the old Log tab) in a page sheet. */
export function FullLogSheet({ visible, onClose, turns, me }: { visible: boolean; onClose: () => void; turns: BattleLogTurn[]; me: string }) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.sheet, { backgroundColor: colors.background }]}>
        <View style={styles.sheetHeader}>
          <Text variant="headline" style={styles.flex}>
            {t('battleLogs.replay.logView', 'Log')}
          </Text>
          <Pressable accessibilityRole="button" hitSlop={hitSlop.md} onPress={onClose} style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : 1 })}>
            <Text variant="headline" tone="accent">
              {t('mobile.common.done', 'Done')}
            </Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <TurnTimeline turns={turns} me={me} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { height: FEED_ITEM, justifyContent: 'center' },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, height: FEED_ITEM - space.xs, paddingHorizontal: space.md, borderRadius: radius.md, borderCurve: 'continuous' },
  marker: { width: size.timelineMarker, alignSelf: 'stretch', marginVertical: space.sm, borderRadius: size.timelineMarker },
  rowText: { flex: 1, minWidth: 0, gap: space.xxs },
  bar: { height: FEED_BAR, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  expand: { flexDirection: 'row', alignItems: 'center', gap: space.xs, height: 26, paddingHorizontal: space.md, borderRadius: radius.pill },
  sheet: { flex: 1 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.gutter, paddingTop: space.xl, paddingBottom: space.md },
  sheetBody: { paddingHorizontal: layout.gutter, paddingBottom: space.huge },
});
