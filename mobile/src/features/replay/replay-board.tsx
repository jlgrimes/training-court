import { replayCardKey, type ReplayBoardState, type ReplayCard, type ReplayPlayerState, type ReplayPokemon } from '@training-court/core';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';

import { t } from '@/i18n';
import { env } from '@/lib/env';
import { Icon, layout, radius, size, space, Text, useTheme } from '@/ui';

import { cardImageUrl, type CardsByKey } from './card-images';
import { groupHand } from './replay-model';

/** Pokémon TCG card proportions (63 x 88 mm). */
const ASPECT = 88 / 63;
/** Card and badge colors from the website's replay (ReplayBoard.module.css). The table itself has no mat: it sits on the app background, so text on it uses theme colors. */
export const MAT = {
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
const cardBackUrl = () => env.webUrl.replace(/\/$/, '') + '/images/replay/pokemon-card-back.jpg';
const MOTION = { enter: ZoomIn.duration(220), exit: FadeOut.duration(160), layout: LinearTransition.duration(220) };

type Inspect = (card: ReplayCard) => void;
type Ctx = { cards: CardsByKey; onInspect: Inspect; width: number; m: Metrics };

/**
 * The board has one fixed height: every zone reserves its full size whether or not it is filled
 * (active / bench slots include the strip for attached cards, the hand row stays when the hand is empty,
 * the stadium row stays without a stadium), so nothing moves between frames. Card sizes come from
 * the height available above the tab bar and its accessory.
 */
const INFO_H = 18;
const GAP = 2;
const BOARD_PAD = 4;
const BENCH_PAD = 2;
const HAND_PAD = 6;
const BENCH_SLOTS = 5;
/** Everything on screen except the board on an iPhone 17 (status bar, header, tabs, tab bar + accessory), minus the safe areas' part. */
const CHROME_H = 322;
const attachW = (w: number) => Math.max(14, w * 0.34);
/** A Pokémon's box: its card plus the strip of attached cards that hangs below it. */
const monH = (w: number) => w * ASPECT + attachW(w) * ASPECT * 0.55;

function sizesAt(width: number, k: number) {
  const activeW = Math.min(80 * k, width * 0.24);
  const benchW = Math.min(46 * k, (width - space.xs * (BENCH_SLOTS - 1)) / BENCH_SLOTS);
  const pileW = Math.min(40 * k, width * 0.11);
  const sideW = Math.min(60 * k, width * 0.17);
  const handW = Math.min(32 * k, width * 0.085);
  const stadiumW = Math.min(26 * k, width * 0.07);
  const prizeW = Math.min((sideW - PRIZE_GAP) / 2, (monH(activeW) - PRIZE_GAP * 2) / 3 / ASPECT);
  const activeRowH = Math.max(monH(activeW), pileW * ASPECT * 2 + space.xs, prizeW * ASPECT * 3 + PRIZE_GAP * 2);
  const benchBoxH = monH(benchW) + BENCH_PAD;
  const handBoxH = handW * ASPECT + HAND_PAD;
  const stadiumH = stadiumW * ASPECT + 4;
  const opp = INFO_H + benchBoxH + activeRowH + GAP * 2;
  const me = activeRowH + benchBoxH + INFO_H + handBoxH + GAP * 3;
  const height = 2 + BOARD_PAD * 2 + GAP * 2 + stadiumH + opp + me;
  return { activeW, benchW, pileW, sideW, handW, stadiumW, prizeW, activeRowH, benchBoxH, handBoxH, stadiumH, height };
}
type Metrics = ReturnType<typeof sizesAt>;

/** The largest cards whose fixed-height board still fits the available height. */
function boardMetrics(width: number, budget: number): Metrics {
  let lo = 0.55;
  let hi = 1.4;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (sizesAt(width, mid).height <= budget) lo = mid;
    else hi = mid;
  }
  return sizesAt(width, lo);
}

function CardBack({ width }: { width: number }) {
  return <Image source={{ uri: cardBackUrl() }} style={{ width, height: width * ASPECT, borderRadius: Math.max(3, width * 0.06), backgroundColor: MAT.back }} contentFit="fill" accessibilityIgnoresInvertColors />;
}

/** One card: its art from the website's card lookup, or its name on a plain face while that loads. */
export function CardFace({ card, width, cards, onInspect, count, badge }: { card: ReplayCard; width: number; cards: CardsByKey; onInspect?: Inspect; count?: number; badge?: string }) {
  const url = cardImageUrl(cards[replayCardKey(card)]);
  const [failed, setFailed] = useState<string>();
  const h = width * ASPECT;
  const r = Math.max(3, width * 0.06);
  const face =
    url && url !== failed ? (
      <Image source={{ uri: url }} style={{ width, height: h, borderRadius: r }} contentFit="cover" transition={120} onError={() => setFailed(url)} accessibilityIgnoresInvertColors />
    ) : (
      <View style={[styles.fallback, { width, height: h, borderRadius: r }]}>
        <Text variant="caption" numberOfLines={4} align="center" style={{ color: MAT.faceInk, fontSize: Math.max(8, Math.min(11, width / 7)), lineHeight: Math.max(10, Math.min(13, width / 6)) }}>
          {card.name}
        </Text>
      </View>
    );
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={(count && count > 1 ? count + ' × ' : '') + card.name} disabled={!onInspect} onPress={() => onInspect?.(card)}>
      {face}
      {count && count > 1 ? <Badge text={String(count)} /> : null}
      {badge ? <Badge text={badge} tone="damage" /> : null}
    </Pressable>
  );
}

/** Count bubble (hand, discard) or the damage pill (dark, like the website). */
function Badge({ text, tone }: { text: string; tone?: 'damage' }) {
  const damage = tone === 'damage';
  return (
    <View style={[styles.badge, damage ? { backgroundColor: MAT.damage, borderColor: MAT.damage } : { backgroundColor: MAT.countBg, borderColor: MAT.countBorder }]}>
      <Text variant="caption" weight="bold" style={{ color: damage ? '#FFFFFF' : MAT.countInk }}>
        {text}
      </Text>
    </View>
  );
}

function Pokemon({ mon, width, ctx, active }: { mon: ReplayPokemon | null; width: number; ctx: Ctx; active?: boolean }) {
  const { colors } = useTheme();
  const boxH = monH(width);
  if (!mon) {
    return (
      <View style={{ width, height: boxH }}>
        <View style={[styles.slot, { borderColor: colors.textTertiary, width, height: width * ASPECT, borderRadius: Math.max(3, width * 0.06) }]} />
      </View>
    );
  }
  const card: ReplayCard = { id: mon.id, name: mon.name, identifier: mon.identifier, known: true };
  const att = attachW(width);
  return (
    <Animated.View entering={MOTION.enter} exiting={MOTION.exit} layout={MOTION.layout} style={[styles.pokemon, { width, height: boxH }]} accessibilityLabel={active ? t('battleLogs.replay.active', 'Active') + ': ' + mon.name : mon.name}>
      <CardFace card={card} width={width} cards={ctx.cards} onInspect={ctx.onInspect} badge={mon.damage > 0 ? String(mon.damage) : undefined} />
      {mon.attachments.length ? (
        <View style={[styles.attachments, { marginTop: -att * ASPECT * 0.45 }]}>
          {mon.attachments.map((a, i) => (
            <Animated.View key={a.id} entering={FadeIn.duration(200)} exiting={MOTION.exit} style={{ marginLeft: i === 0 ? 0 : -att * 0.55 }}>
              <CardFace card={a} width={att} cards={ctx.cards} onInspect={ctx.onInspect} />
            </Animated.View>
          ))}
        </View>
      ) : null}
      {mon.status.length ? (
        // Over the top of the card, so a status never changes the box.
        <View pointerEvents="none" style={[styles.status, { backgroundColor: MAT.damage }]}>
          <Text variant="caption" weight="semibold" numberOfLines={1} style={styles.statusText}>
            {mon.status.join(', ')}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Every game starts with six prizes (the reconstruction starts each player at 6). */
const PRIZE_SLOTS = 6;
const PRIZE_GAP = 2;

/** The prize zone like a real table: two columns of three. Remaining prizes are card backs, taken ones empty slots. */
function Prizes({ count, width }: { count: number; width: number }) {
  const { colors } = useTheme();
  const remaining = Math.max(0, Math.min(PRIZE_SLOTS, count));
  return (
    <View style={[styles.prizeGrid, { width: width * 2 + PRIZE_GAP }]} accessibilityLabel={t('battleLogs.replay.prizes', 'Prizes') + ' ' + count}>
      {Array.from({ length: PRIZE_SLOTS }).map((_, i) =>
        i < remaining ? (
          <Animated.View key={i} exiting={MOTION.exit}>
            <CardBack width={width} />
          </Animated.View>
        ) : (
          <View key={i} style={[styles.slot, { borderColor: colors.textTertiary, width, height: width * ASPECT, borderRadius: 3 }]} />
        ),
      )}
    </View>
  );
}

function ZoneLabel({ label, value }: { label: string; value: number | string }) {
  return (
    <Text variant="caption" tone="secondary" numberOfLines={1}>
      {label} <Text variant="caption" weight="semibold">{String(value)}</Text>
    </Text>
  );
}

/** Your hand: one fixed-height row, kept (empty) when there are no cards. The opponent's count is in their info row. */
function Hand({ player, ctx }: { player: ReplayPlayerState; ctx: Ctx }) {
  const groups = groupHand(player.hand.knownCards);
  const hidden = player.hand.unknownCount;
  const w = ctx.m.handW;
  return (
    <View style={[styles.hand, { height: ctx.m.handBoxH }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.handScroll} contentContainerStyle={styles.handCards}>
        {groups.map(({ card, count }) => (
          <Animated.View key={replayCardKey(card)} entering={MOTION.enter} exiting={MOTION.exit} layout={MOTION.layout}>
            <CardFace card={card} width={w} cards={ctx.cards} onInspect={ctx.onInspect} count={count} />
          </Animated.View>
        ))}
        {hidden > 0 ? (
          <View accessibilityLabel={hidden + ' ' + t('battleLogs.replay.unknownCards', 'unknown')}>
            <CardBack width={w} />
            <Badge text={String(hidden)} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Field({ player, mine, ctx, onDiscard }: { player: ReplayPlayerState; mine: boolean; ctx: Ctx; onDiscard: (p: ReplayPlayerState) => void }) {
  const { colors } = useTheme();
  const { activeW, benchW, pileW, sideW, prizeW, activeRowH, benchBoxH } = ctx.m;
  const top = player.discard.at(-1);

  const info = (
    <View style={[styles.info, { height: INFO_H }]}>
      <View style={[styles.dot, { backgroundColor: mine ? MAT.dotMine : MAT.dotOpp }]} />
      <Text variant="footnote" weight="semibold" numberOfLines={1} style={styles.flex}>
        {player.name}
      </Text>
      <ZoneLabel label={t('battleLogs.replay.hand', 'Hand')} value={player.hand.knownCards.length + player.hand.unknownCount} />
      <ZoneLabel label={t('battleLogs.replay.prizes', 'Prizes')} value={player.prizesRemaining} />
    </View>
  );
  const piles = (
    <View style={styles.piles}>
      <View accessibilityLabel={t('battleLogs.replay.deck', 'Deck')}>
        <CardBack width={pileW} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={player.name + ': ' + t('battleLogs.replay.discard', 'Discard') + ' (' + player.discard.length + ')'} onPress={() => onDiscard(player)}>
        {top ? <CardFace card={top} width={pileW} cards={ctx.cards} /> : <View style={[styles.slot, { borderColor: colors.textTertiary, width: pileW, height: pileW * ASPECT, borderRadius: 4 }]} />}
        <Badge text={String(player.discard.length)} />
      </Pressable>
    </View>
  );
  // A bench of more than five overlaps its cards instead of wrapping, so the row stays one line tall.
  const n = player.bench.length;
  const benchGap = n > BENCH_SLOTS ? Math.min(space.xs, (ctx.width - n * benchW) / (n - 1)) : space.xs;
  const bench = (
    <View style={[styles.bench, { height: benchBoxH, borderColor: colors.border }]} accessibilityLabel={t('battleLogs.replay.bench', 'Bench')}>
      {player.bench.map((m, i) => (
        <View key={m.id} style={i === 0 ? undefined : { marginLeft: benchGap }}>
          <Pokemon mon={m} width={benchW} ctx={ctx} />
        </View>
      ))}
      {player.bench.length === 0 ? <Pokemon mon={null} width={benchW} ctx={ctx} /> : null}
    </View>
  );
  const prizes = (
    <View style={[styles.side, { width: sideW }]}>
      <Prizes count={player.prizesRemaining} width={prizeW} />
    </View>
  );
  const deckSide = <View style={[styles.side, { width: sideW }]}>{piles}</View>;
  // Prizes on your left and deck / discard on your right; the opponent's are mirrored across the table.
  const active = (
    <View style={[styles.activeRow, { height: activeRowH }]}>
      {mine ? prizes : deckSide}
      <View style={styles.activeSlot}>
        <Pokemon mon={player.active} width={activeW} ctx={ctx} active />
      </View>
      {mine ? deckSide : prizes}
    </View>
  );
  // Mirror the opponent like a real table: their active faces yours across the middle.
  return (
    <View accessibilityLabel={player.name} style={styles.field}>
      {mine ? (
        <>
          {active}
          {bench}
          {info}
          <Hand player={player} ctx={ctx} />
        </>
      ) : (
        <>
          {/* The opponent's hand is all face down: its count in the info row says it all, without a row of card backs. */}
          {info}
          {bench}
          {active}
        </>
      )}
    </View>
  );
}

/** The replay table: opponent on top, stadium in the middle, you at the bottom. */
export function ReplayBoard({ board, perspective, cards, width: measured, height }: { board: ReplayBoardState; perspective: string; cards: CardsByKey; /** Board width (measured by the viewer); defaults to the window minus gutters. */ width?: number; /** Height the board must fit in; defaults to the window minus the screen's chrome. */ height?: number }) {
  const { colors } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const width = (measured ?? Math.min(size.contentMaxWidth, windowWidth - layout.gutter * 2)) - space.md * 2;
  const [inspected, setInspected] = useState<ReplayCard | null>(null);
  const [discardOf, setDiscardOf] = useState<ReplayPlayerState | null>(null);
  const me = board.players[perspective];
  const opp = board.playerOrder.map((n) => board.players[n]).find((p) => p && p.name !== perspective);
  const m = boardMetrics(width, height ?? windowHeight - CHROME_H);
  const ctx: Ctx = { cards, onInspect: setInspected, width, m };
  const discard = discardOf ? board.players[discardOf.name]?.discard ?? [] : [];
  return (
    <View accessibilityLabel={t('battleLogs.replay.board', 'Replay board')} style={styles.board}>
      {opp ? <Field player={opp} mine={false} ctx={ctx} onDiscard={setDiscardOf} /> : null}
      <View style={[styles.center, { height: m.stadiumH }]}>
        {board.stadium ? (
          <View style={[styles.stadium, { backgroundColor: colors.surfaceMuted }]} accessibilityLabel={t('battleLogs.replay.stadium', 'Stadium') + ': ' + board.stadium.name}>
            <CardFace card={board.stadium} width={m.stadiumW} cards={cards} onInspect={setInspected} />
            <Text variant="caption" tone="secondary">
              {t('battleLogs.replay.stadium', 'Stadium')}
            </Text>
          </View>
        ) : (
          <View style={[styles.centerLine, { backgroundColor: colors.border }]} />
        )}
      </View>
      {me ? <Field player={me} mine ctx={ctx} onDiscard={setDiscardOf} /> : null}

      <Modal visible={!!inspected} transparent animationType="fade" onRequestClose={() => setInspected(null)}>
        <Pressable style={styles.overlay} accessibilityRole="button" accessibilityLabel={t('battleLogs.replay.close', 'Close')} onPress={() => setInspected(null)}>
          {inspected ? (
            <Animated.View entering={ZoomIn.duration(180)}>
              <CardFace card={inspected} width={Math.min(320, windowWidth * 0.78)} cards={cards} />
              <Text variant="headline" align="center" style={styles.inspectName}>
                {inspected.name}
              </Text>
            </Animated.View>
          ) : null}
        </Pressable>
      </Modal>

      <Modal visible={!!discardOf} transparent animationType="slide" onRequestClose={() => setDiscardOf(null)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={styles.sheetHeader}>
              <Text variant="headline" numberOfLines={1} style={styles.flex}>
                {(discardOf?.name ?? '') + ': ' + t('battleLogs.replay.discard', 'Discard') + ' (' + discard.length + ')'}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('battleLogs.replay.close', 'Close')} onPress={() => setDiscardOf(null)} hitSlop={12}>
                <Icon sf="xmark.circle.fill" md="close" size={size.icon.lg} color={colors.textTertiary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.discardGrid}>
              {discard.length === 0 ? (
                <Text variant="subhead" tone="secondary">
                  {t('battleLogs.replay.empty', 'Empty')}
                </Text>
              ) : (
                discard.map((c) => <CardFace key={c.id} card={c} width={Math.min(84, (width - space.sm * 4) / 4)} cards={cards} onInspect={(card) => { setDiscardOf(null); setInspected(card); }} />)
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { gap: GAP, paddingVertical: BOARD_PAD },
  field: { paddingHorizontal: space.md, gap: GAP },
  info: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  flex: { flex: 1 },
  hand: { gap: space.xxs },
  handScroll: { flexGrow: 0 },
  handCards: { gap: space.xs, paddingTop: HAND_PAD, alignItems: 'flex-start' },
  bench: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', paddingTop: 1, borderTopWidth: StyleSheet.hairlineWidth },
  activeRow: { flexDirection: 'row', alignItems: 'center' },
  activeSlot: { flex: 1, alignItems: 'center' },
  side: { alignItems: 'center' },
  piles: { gap: space.xs, alignItems: 'center' },
  pokemon: { alignItems: 'center' },
  status: { position: 'absolute', top: 3, alignSelf: 'center', maxWidth: '100%', borderRadius: 4, paddingHorizontal: 3 },
  statusText: { color: '#FFFFFF', fontSize: 9, lineHeight: 11 },
  attachments: { flexDirection: 'row', justifyContent: 'center' },
  slot: { borderWidth: 1, borderStyle: 'dashed' },
  fallback: { borderWidth: 1, borderColor: MAT.faceBorder, backgroundColor: MAT.faceBg, alignItems: 'center', justifyContent: 'center', padding: 3 },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 1, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  prizeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: PRIZE_GAP },
  center: { alignItems: 'center', justifyContent: 'center', minHeight: 6 },
  centerLine: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  stadium: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: 2, paddingRight: space.sm, borderRadius: 6 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: space.lg },
  inspectName: { color: '#FFFFFF', marginTop: space.md },
  sheet: { alignSelf: 'stretch', maxHeight: '80%', borderRadius: radius.xl, padding: space.lg, gap: space.md },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  discardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
