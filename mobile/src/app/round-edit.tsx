import { convertGameResultsToRoundResult, isGameLocked, MATCH_END_REASONS, matchEndResult, nextRoundNumber } from '@training-court/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useSaveRound, useTournament } from '@/data/queries';
import { RoundConflictError, type Game } from '@/data/types';
import { openDeckPicker } from '@/features/deck-picker/store';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { matchEndLabel } from '@/features/tournaments/labels';
import { t } from '@/i18n';
import { archetypeLabel, Card, DeckSprites, haptics, Icon, NativeSegmented, opacity, PressableCard, radius, ResultBadge, resultTint, size, space, Text, useTheme } from '@/ui';

const uuid = () => globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

type ToggleOption = { value: string; label: string; /** Colors when selected (default: neutral, like the segmented control). */ tint?: { fill: string; text: string } };

/** Pill of same-width choices, so the rows of a form line up in columns. Tapping the selected one clears it. */
function Toggle({ options, value, onChange, disabled, itemWidth }: { options: ToggleOption[]; value: string | undefined; onChange: (v: string) => void; disabled?: boolean; itemWidth: number }) {
  const { colors, dark } = useTheme();
  const neutral = { fill: dark ? colors.divider : colors.surface, text: colors.text };
  return (
    <View style={[styles.toggle, { backgroundColor: colors.surfaceMuted, opacity: disabled ? opacity.disabled : 1 }]}>
      {options.map((o) => {
        const selected = o.value === value;
        const tint = o.tint ?? neutral;
        return (
          <Pressable
            key={o.value}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            onPress={() => {
              haptics.tap();
              onChange(selected ? '' : o.value);
            }}
            style={[styles.toggleItem, { width: itemWidth }, selected && { backgroundColor: tint.fill }]}>
            <Text variant="subhead" weight="bold" tone="secondary" numberOfLines={1} maxFontSizeMultiplier={1.2} style={selected && { color: tint.text }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function RoundEditScreen() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  // Upright, only the folded iPhone Duo has a side inset, for the camera and clock above this sheet.
  // Insetting for them would leave an empty strip down the right.
  const edges: ('left' | 'right')[] = width > height ? ['left', 'right'] : [];
  const params = useLocalSearchParams<{ game?: string; tournamentId: string; roundId?: string; roundNum?: string }>();
  const game: Game = 'ptcg';
  const q = useTournament(params.tournamentId, game);
  const save = useSaveRound(game, params.tournamentId);
  const existing = useMemo(() => q.data?.rounds.find((r) => r.id === params.roundId), [q.data, params.roundId]);
  const [deck, setDeck] = useState<string | null>(null);
  const [result, setResult] = useState<string[]>([]);
  const [turnOrders, setTurnOrders] = useState<string[]>([]);
  const [matchEnd, setMatchEnd] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  // The detail screen passes the next number it saw. Once that number turns out to be taken
  // (another device or tab saved it), number the draft from the refreshed list instead, so
  // the next save can succeed rather than hitting the same conflict again.
  const [numberTaken, setNumberTaken] = useState(false);
  const roundNum = existing?.round_num ?? (numberTaken || !params.roundNum ? (q.data ? nextRoundNumber(q.data.rounds) : 1) : Number(params.roundNum));
  const newId = useRef(uuid());
  const loaded = useRef(false);

  useEffect(() => {
    if (!existing || loaded.current) return;
    loaded.current = true;
    setDeck(existing.deck);
    setResult(existing.result ?? []);
    setTurnOrders(existing.turn_orders ?? (existing.result ?? []).map(() => ''));
    setMatchEnd(existing.match_end_reason);
  }, [existing]);

  const disabledGame = (pos: number) => isGameLocked(result, pos, !!matchEnd);

  const setGame = (pos: number, v: string) => {
    const next = [...result];
    if (v === '') next.splice(pos);
    else next[pos] = v;
    setResult(next);
    if (v === '') setTurnOrders(turnOrders.slice(0, pos));
  };

  const setOrder = (pos: number, v: string) => {
    const next = [...turnOrders];
    next[pos] = v;
    setTurnOrders(next);
  };

  const changed =
    !existing ||
    existing.deck !== deck ||
    (existing.result ?? []).join() !== result.join() ||
    existing.match_end_reason !== matchEnd ||
    (existing.turn_orders?.join() ?? '') !== turnOrders.join();
  const valid = matchEnd !== null || (!!deck && result.length > 0);
  const canSave = changed && valid && !save.isPending;

  const submit = async () => {
    if (!canSave) return;
    setConflict(false);
    try {
      await save.mutateAsync({ id: existing?.id, newId: newId.current, roundNum, result, deck: matchEnd ? null : deck, turnOrders, matchEndReason: matchEnd });
      haptics.success();
      router.back();
    } catch (e) {
      if (e instanceof RoundConflictError && e.alreadySavedByUs) {
        haptics.success();
        router.back();
        return;
      }
      if (e instanceof RoundConflictError) {
        setConflict(true);
        setNumberTaken(true);
      }
      haptics.error();
    }
  };

  const roundResult = result.length ? convertGameResultsToRoundResult(result) : null;

  return (
    <>
      <Screen
        edges={edges}
        contentStyle={styles.content}
        sheetHeader={
          <SheetHeader
            edges={edges}
            title={`${t('tournaments.rounds.round', 'Round')} ${roundNum}`}
            onCancel={() => router.back()}
            actionLabel={save.isPending ? t('mobile.common.saving', 'Saving…') : t('battleLogs.notes.save', 'Save')}
            actionDisabled={!canSave}
            onAction={submit}
          />
        }>
        <NativeSegmented<string>
          value={matchEnd ?? 'none'}
          onChange={(v) => {
            const next = v === 'none' ? null : v;
            setMatchEnd(next);
            setResult(matchEndResult(next));
          }}
          options={[{ value: 'none', label: t('mobile.round.played', 'Played') }, ...MATCH_END_REASONS.map((r) => ({ value: r, label: matchEndLabel(r) ?? r }))]}
        />

        {!matchEnd ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
            <PressableCard onPress={() => openDeckPicker(deck ?? '', t('battleLogs.input.opponentsDeck', "Opponent's deck"), (v) => setDeck(v || null))} style={styles.deck}>
              {deck ? <DeckSprites archetype={deck} size={size.sprite.md} /> : <Icon name="circle-plus" size={size.icon.xl} color={colors.accent} />}
              <View style={styles.flex}>
                <Text variant="overline" tone="secondary">
                  {t('battleLogs.input.opponentsDeck', "Opponent's deck")}
                </Text>
                <Text variant="headline" numberOfLines={1}>
                  {deck ? archetypeLabel(deck) : t('mobile.round.pickTheirDeck', 'Pick their deck')}
                </Text>
              </View>
              <Icon name="chevron-right" size={size.icon.xs} color={colors.textTertiary} />
            </PressableCard>
          </Animated.View>
        ) : null}

        <Animated.View layout={LinearTransition}>
          <Card style={styles.section}>
            <View style={styles.resultHeader}>
              <Text variant="overline" tone="secondary" style={styles.flex}>
                {t('tournaments.rounds.result', 'Result')}
              </Text>
              {roundResult ? <ResultBadge result={roundResult} soft /> : null}
            </View>
            {[0, 1, 2].map((pos) => {
              // An ID, no show or bye has no games to fill in.
              if (matchEnd || disabledGame(pos)) return null;
              return (
                <Animated.View key={pos} entering={FadeIn} exiting={FadeOut} style={styles.game}>
                  <Text variant="subhead" weight="semibold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.flex}>
                    {t('mobile.round.game', 'Game {n}', { n: pos + 1 })}
                  </Text>
                  {/* Game 2 can't be a tie. Its pill is one choice shorter, but keeps the full width so 1st / 2nd still line up. */}
                  <View style={styles.resultColumn}>
                    <Toggle
                      itemWidth={RESULT_ITEM}
                      value={result[pos]}
                      onChange={(v) => setGame(pos, v)}
                      options={[{ value: 'W', label: 'W', tint: resultTint('W', colors) }, { value: 'L', label: 'L', tint: resultTint('L', colors) }, ...(pos !== 1 ? [{ value: 'T', label: 'T', tint: resultTint('T', colors) }] : [])]}
                    />
                  </View>
                  <Toggle
                    itemWidth={ORDER_ITEM}
                    value={turnOrders[pos] || undefined}
                    onChange={(v) => setOrder(pos, v)}
                    disabled={!result[pos]}
                    options={[{ value: '1', label: '1st' }, { value: '2', label: '2nd' }]}
                  />
                </Animated.View>
              );
            })}
          </Card>
        </Animated.View>

        {conflict ? (
          <Card style={styles.section}>
            <Text variant="headline">{t('tournaments.rounds.conflictTitle', 'Round already saved')}</Text>
            <Text variant="footnote" tone="secondary">
              {t('tournaments.rounds.conflictDescription', 'The round list has been refreshed. Review the round number before saving your draft.')}
            </Text>
          </Card>
        ) : save.isError ? (
          <Text variant="footnote" tone="loss">
            {t('common.errorTitle', 'Uh oh! Something went wrong.')} {save.error.message}
          </Text>
        ) : null}
      </Screen>
    </>
  );
}

/** Widths of one W / L / T and one 1st / 2nd choice. */
const RESULT_ITEM = 40;
const ORDER_ITEM = 48;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: space.md },
  section: { gap: space.md },
  deck: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  resultHeader: { flexDirection: 'row', alignItems: 'center' },
  game: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  resultColumn: { width: RESULT_ITEM * 3 + space.xxs * 2, alignItems: 'flex-start' },
  toggle: { flexDirection: 'row', borderRadius: radius.pill, padding: space.xxs },
  toggleItem: { height: size.control.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
