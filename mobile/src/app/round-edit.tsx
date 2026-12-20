import { convertGameResultsToRoundResult } from '@training-court/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useSaveRound, useTournament } from '@/data/queries';
import { RoundConflictError, type Game } from '@/data/types';
import { openDeckPicker } from '@/features/deck-picker/store';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { MATCH_END_REASONS, matchEndLabel, nextRoundNumber } from '@/features/tournaments/labels';
import { t } from '@/i18n';
import { archetypeLabel, Button, Card, DeckSprites, haptics, Icon, NativeSegmented, opacity, PressableCard, radius, ResultBadge, size, space, Text, useTheme } from '@/ui';

const uuid = () => globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

function Toggle({ options, value, onChange, disabled }: { options: { value: string; label: string }[]; value: string | undefined; onChange: (v: string) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.toggle, { backgroundColor: colors.surfaceMuted, opacity: disabled ? opacity.disabled : 1 }]}>
      {options.map((o) => {
        const selected = o.value === value;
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
            style={[styles.toggleItem, selected && { backgroundColor: colors.accent }]}>
            <Text variant="subhead" weight="bold" tone={selected ? 'onAccent' : 'primary'}>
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

  // Same rules as the website's RoundResultInput.
  const disabledGame = (pos: number) => {
    if (pos >= 1 && result[0] === 'T') return true;
    if (pos >= 1 && matchEnd) return true;
    if (pos === 1) return result.length < 1;
    if (pos === 2) return result.length < 2 || result[0] === result[1];
    return false;
  };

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
      <Screen contentStyle={styles.content} sheetHeader={<SheetHeader title={`${t('tournaments.rounds.round', 'Round')} ${roundNum}`} onCancel={() => router.back()} cancelLabel={t('common.cancel', 'Cancel')} actionLabel={t('battleLogs.notes.save', 'Save')} actionDisabled={!canSave} onAction={submit} />}>
        <Card style={styles.section}>
          <Text variant="overline" tone="secondary">
            {t('mobile.round.endedEarly', 'Match ended early?')}
          </Text>
          <NativeSegmented<string>
            value={matchEnd ?? 'none'}
            onChange={(v) => {
              // Same as the website's TournamentRoundEdit: an ID is a tie, a no show or bye is a win, back to Played clears it.
              const next = v === 'none' ? null : v;
              setMatchEnd(next);
              setResult(next === 'ID' ? ['T'] : next ? ['W'] : []);
            }}
            options={[{ value: 'none', label: t('mobile.round.played', 'Played') }, ...MATCH_END_REASONS.map((r) => ({ value: r, label: matchEndLabel(r) ?? r }))]}
          />
        </Card>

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
              {roundResult ? <ResultBadge result={roundResult} /> : null}
            </View>
            {[0, 1, 2].map((pos) => {
              const off = disabledGame(pos);
              if (off && pos > 0) return null;
              return (
                <Animated.View key={pos} entering={FadeIn} exiting={FadeOut} style={styles.game}>
                  <Text variant="subhead" weight="semibold" style={styles.gameLabel}>
                    {t('mobile.round.game', 'Game {n}', { n: pos + 1 })}
                  </Text>
                  <Toggle
                    value={result[pos]}
                    onChange={(v) => setGame(pos, v)}
                    options={[{ value: 'W', label: 'W' }, { value: 'L', label: 'L' }, ...(pos !== 1 ? [{ value: 'T', label: 'T' }] : [])]}
                  />
                  <Toggle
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
        <Button title={existing ? t('mobile.round.save', 'Save round') : t('mobile.round.add', 'Add round')} size="lg" disabled={!canSave} loading={save.isPending} onPress={submit} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: space.md },
  section: { gap: space.md },
  deck: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  resultHeader: { flexDirection: 'row', alignItems: 'center' },
  game: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  gameLabel: { width: size.formLabelWidth },
  toggle: { flexDirection: 'row', borderRadius: radius.pill, padding: space.xxs, gap: space.xxs },
  toggleItem: { minWidth: size.control.sm, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill, alignItems: 'center' },
});
