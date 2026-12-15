import { replayCardKey, type ReplayBoardState, type ReplayCard, type ReplayPlayerState, type ReplayPokemon } from '@training-court/core';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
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
/** The website's replay playmat (ReplayBoard.module.css): a fixed light table in both themes. */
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
type Ctx = { cards: CardsByKey; onInspect: Inspect; width: number };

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
  if (!mon) return <View style={[styles.slot, { width, height: width * ASPECT, borderRadius: Math.max(3, width * 0.06) }]} />;
  const card: ReplayCard = { id: mon.id, name: mon.name, identifier: mon.identifier, known: true };
  const att = Math.max(14, width * 0.34);
  return (
    <Animated.View entering={MOTION.enter} exiting={MOTION.exit} layout={MOTION.layout} style={[styles.pokemon, { width }]} accessibilityLabel={active ? t('battleLogs.replay.active', 'Active') + ': ' + mon.name : mon.name}>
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
        <Text variant="caption" weight="semibold" numberOfLines={1} align="center" style={{ color: MAT.damage }}>
          {mon.status.join(', ')}
        </Text>
      ) : null}
    </Animated.View>
  );
}

function Prizes({ count, small }: { count: number; small: number }) {
  return (
    <View style={styles.prizeRow} accessibilityLabel={t('battleLogs.replay.prizes', 'Prizes') + ' ' + count}>
      <View style={styles.prizeCards}>
        {Array.from({ length: Math.max(0, count) }).map((_, i) => (
          <View key={i} style={{ marginLeft: i === 0 ? 0 : -small * 0.55 }}>
            <CardBack width={small} />
          </View>
        ))}
      </View>
    </View>
  );
}

function ZoneLabel({ label, value }: { label: string; value: number | string }) {
  return (
    <Text variant="caption" numberOfLines={1} style={{ color: MAT.ink }}>
      {label} <Text variant="caption" weight="semibold" style={{ color: MAT.ink }}>{String(value)}</Text>
    </Text>
  );
}

function Hand({ player, mine, ctx }: { player: ReplayPlayerState; mine: boolean; ctx: Ctx }) {
  const total = player.hand.knownCards.length + player.hand.unknownCount;
  const groups = mine ? groupHand(player.hand.knownCards) : [];
  const hidden = mine ? player.hand.unknownCount : total;
  const w = Math.max(34, ctx.width * 0.12);
  return (
    <View style={styles.hand}>
      <ZoneLabel label={t('battleLogs.replay.hand', 'Hand')} value={total} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.handCards}>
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
  const activeW = Math.min(118, ctx.width * 0.25);
  const benchSlots = Math.max(5, player.bench.length);
  const benchW = Math.min(64, (ctx.width - space.xs * (benchSlots - 1) - space.md * 2) / benchSlots);
  const pileW = Math.min(52, ctx.width * 0.13);
  const top = player.discard.at(-1);

  const info = (
    <View style={styles.info}>
      <View style={[styles.dot, { backgroundColor: mine ? MAT.dotMine : MAT.dotOpp }]} />
      <Text variant="footnote" weight="semibold" numberOfLines={1} style={[styles.flex, { color: MAT.ink }]}>
        {player.name}
      </Text>
      <Prizes count={player.prizesRemaining} small={Math.max(12, pileW * 0.36)} />
      <ZoneLabel label={t('battleLogs.replay.prizes', 'Prizes')} value={player.prizesRemaining} />
    </View>
  );
  const piles = (
    <View style={styles.piles}>
      <View accessibilityLabel={t('battleLogs.replay.deck', 'Deck')}>
        <CardBack width={pileW} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={player.name + ': ' + t('battleLogs.replay.discard', 'Discard') + ' (' + player.discard.length + ')'} onPress={() => onDiscard(player)}>
        {top ? <CardFace card={top} width={pileW} cards={ctx.cards} /> : <View style={[styles.slot, { width: pileW, height: pileW * ASPECT, borderRadius: 4 }]} />}
        <Badge text={String(player.discard.length)} />
      </Pressable>
    </View>
  );
  const bench = (
    <View style={styles.bench} accessibilityLabel={t('battleLogs.replay.bench', 'Bench')}>
      {player.bench.map((m) => (
        <Pokemon key={m.id} mon={m} width={benchW} ctx={ctx} />
      ))}
      {player.bench.length === 0 ? <Pokemon mon={null} width={benchW} ctx={ctx} /> : null}
    </View>
  );
  const active = (
    <View style={styles.activeRow}>
      <View style={[styles.side, { width: pileW }]} />
      <View style={styles.activeSlot}>
        <Pokemon mon={player.active} width={activeW} ctx={ctx} active />
      </View>
      <View style={[styles.side, { width: pileW }]}>{piles}</View>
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
          <Hand player={player} mine ctx={ctx} />
        </>
      ) : (
        <>
          {info}
          <Hand player={player} mine={false} ctx={ctx} />
          {bench}
          {active}
        </>
      )}
    </View>
  );
}

/** The replay table: opponent on top, stadium in the middle, you at the bottom. */
export function ReplayBoard({ board, perspective, cards, width: measured }: { board: ReplayBoardState; perspective: string; cards: CardsByKey; /** Board width (measured by the viewer); defaults to the window minus gutters. */ width?: number }) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const width = (measured ?? Math.min(size.contentMaxWidth, windowWidth - layout.gutter * 2)) - space.md * 2;
  const [inspected, setInspected] = useState<ReplayCard | null>(null);
  const [discardOf, setDiscardOf] = useState<ReplayPlayerState | null>(null);
  const me = board.players[perspective];
  const opp = board.playerOrder.map((n) => board.players[n]).find((p) => p && p.name !== perspective);
  const ctx: Ctx = { cards, onInspect: setInspected, width };
  const discard = discardOf ? board.players[discardOf.name]?.discard ?? [] : [];
  return (
    <LinearGradient colors={[MAT.from, MAT.to, MAT.from]} accessibilityLabel={t('battleLogs.replay.board', 'Replay board')} style={styles.board}>
      {opp ? <Field player={opp} mine={false} ctx={ctx} onDiscard={setDiscardOf} /> : null}
      <View style={styles.center}>
        {board.stadium ? (
          <View style={[styles.stadium, { backgroundColor: MAT.stadiumBg }]} accessibilityLabel={t('battleLogs.replay.stadium', 'Stadium') + ': ' + board.stadium.name}>
            <CardFace card={board.stadium} width={Math.min(52, width * 0.13)} cards={cards} onInspect={setInspected} />
            <Text variant="caption" style={{ color: MAT.ink }}>
              {t('battleLogs.replay.stadium', 'Stadium')}
            </Text>
          </View>
        ) : (
          <View style={[styles.centerLine, { backgroundColor: MAT.line }]} />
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
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  board: { gap: space.xs, borderRadius: 16, borderCurve: 'continuous', borderWidth: 1, borderColor: MAT.border, overflow: 'hidden', paddingVertical: space.sm },
  field: { paddingHorizontal: space.md, gap: space.sm },
  info: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  flex: { flex: 1 },
  hand: { gap: space.xxs },
  handCards: { gap: space.xs, paddingVertical: space.xxs },
  bench: { flexDirection: 'row', justifyContent: 'center', gap: space.xs, flexWrap: 'wrap', paddingVertical: space.xxs, borderTopWidth: StyleSheet.hairlineWidth, borderColor: MAT.line },
  activeRow: { flexDirection: 'row', alignItems: 'center' },
  activeSlot: { flex: 1, alignItems: 'center' },
  side: { alignItems: 'center' },
  piles: { gap: space.xs, alignItems: 'center' },
  pokemon: { alignItems: 'center', gap: space.xxs },
  attachments: { flexDirection: 'row', justifyContent: 'center' },
  slot: { borderWidth: 1, borderStyle: 'dashed', borderColor: MAT.faceBorder },
  fallback: { borderWidth: 1, borderColor: MAT.faceBorder, backgroundColor: MAT.faceBg, alignItems: 'center', justifyContent: 'center', padding: 3 },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 1, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  prizeRow: { flexDirection: 'row', alignItems: 'center' },
  prizeCards: { flexDirection: 'row' },
  center: { alignItems: 'center', justifyContent: 'center', minHeight: space.lg },
  centerLine: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  stadium: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: 5, borderRadius: 6 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: space.lg },
  inspectName: { color: '#FFFFFF', marginTop: space.md },
  sheet: { alignSelf: 'stretch', maxHeight: '80%', borderRadius: radius.xl, padding: space.lg, gap: space.md },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  discardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
