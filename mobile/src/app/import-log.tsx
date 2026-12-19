import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  defaultLogFormat,
  getBattleLogMetadataFromLog,
  logFormats,
  parseBattleLog,
  samePtcglUsername,
  type BattleLog,
} from '@training-court/core';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useAuth } from '@/auth/auth-provider';
import { DEMO_LOG } from '@/data/demo-log';
import { useImportLog, useUserData } from '@/data/queries';
import { openDeckPicker } from '@/features/deck-picker/store';
import { FORMAT_KEY } from '@/features/logs/quick-import';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { t } from '@/i18n';
import {
  archetypeLabel,
  Button,
  Card,
  ChoicePicker,
  DeckSprites,
  haptics,
  Icon,
  IconTile,
  NativeSegmented,
  radius,
  ResultBadge,
  size,
  space,
  Text,
  TextField,
  useTheme,
} from '@/ui';

type Parsed = { log: BattleLog } | { error: string } | null;

function parse(text: string): Parsed {
  if (!text.trim()) return null;
  try {
    const log = parseBattleLog(text, '', '', '', '', null);
    if (log.players.length < 2) return { error: 'parse' };
    return { log };
  } catch {
    return { error: 'parse' };
  }
}

/** Cheap check before we ask for the clipboard text: PTCGL exports always contain these lines. */
const looksLikeBattleLog = (text: string) => /Setup|Turn #|'s Turn/.test(text);

export default function ImportLogScreen() {
  const { colors } = useTheme();
  const { isDemo } = useAuth();
  const user = useUserData();
  const mutation = useImportLog();
  const params = useLocalSearchParams<{ log?: string }>();
  const [text, setLogText] = useState(() => (typeof params.log === 'string' ? params.log : ''));
  const [manual, setManual] = useState(false);
  const [clipboardHasText, setClipboardHasText] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [pickedFormat, setFormat] = useState<string | null>(null);
  const [lastFormat, setLastFormat] = useState<string | null>(null);
  const [myOverride, setMyDeck] = useState<string | null>(null);
  const [oppOverride, setOppDeck] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(FORMAT_KEY).then(setLastFormat).catch(() => {});
  }, []);

  // hasStringAsync never triggers the iOS paste prompt, so we can light up the paste
  // affordance whenever there's text waiting, and re-check when coming back from PTCGL.
  const checkClipboard = useCallback(() => {
    Clipboard.hasStringAsync().then(setClipboardHasText).catch(() => setClipboardHasText(false));
  }, []);
  useEffect(() => {
    checkClipboard();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && checkClipboard());
    return () => sub.remove();
  }, [checkClipboard]);

  const parsed = useMemo(() => parse(text), [text]);
  const log = parsed && 'log' in parsed ? parsed.log : null;
  const names = useMemo(() => log?.players.map((p) => p.name) ?? [], [log]);

  // Keep only explicit choices in state so a late profile load cannot overwrite a selection.
  const player = selectedPlayer ?? names.find((name) => samePtcglUsername(name, user.data?.live_screen_name)) ?? null;
  const meta = log && player ? getBattleLogMetadataFromLog(log, player) : null;
  const myDeck = myOverride ?? meta?.archetype ?? '';
  const oppDeck = oppOverride ?? meta?.opp_archetype ?? '';
  // Same rule as quick import and the website: the current format unless you last picked Expanded.
  const format = pickedFormat ?? defaultLogFormat(lastFormat);

  function setPlayer(next: string | null) {
    if (next !== null && next === player) return;
    setSelectedPlayer(next);
    setMyDeck(null);
    setOppDeck(null);
  }

  function setText(next: string) {
    if (next === text) return;
    setLogText(next);
    setPlayer(null);
  }

  useEffect(() => {
    if (log) haptics.success();
    else if (parsed && 'error' in parsed) haptics.error();
  }, [log, parsed]);

  const accept = (value: string | null | undefined) => {
    if (!value?.trim()) {
      setPasteError(t('battleLogs.input.clipboardEmpty', 'Clipboard is empty'));
      haptics.error();
      return;
    }
    setPasteError(null);
    setText(value);
  };

  const pasteFallback = async () => accept(await Clipboard.getStringAsync().catch(() => ''));

  const save = async () => {
    if (!log || !player || !meta?.result || !meta.turn_order) return;
    try {
      const res = await mutation.mutateAsync({
        log: text,
        playerName: player,
        archetype: myDeck.trim() || null,
        oppArchetype: oppDeck.trim() || null,
        turnOrder: meta.turn_order as '1' | '2',
        result: meta.result as 'W' | 'L',
        format,
      });
      void AsyncStorage.setItem(FORMAT_KEY, format);
      haptics.success();
      router.back();
      router.push({ pathname: '/logs/[id]', params: { id: res.id } });
    } catch {
      haptics.error();
    }
  };

  const clear = () => {
    haptics.tap();
    setText('');
    setManual(false);
  };

  const nativePaste = Platform.OS === 'ios' && Clipboard.isPasteButtonAvailable;
  const turns = log ? Math.max(0, log.sections.length - 1) : 0;

  return (
    <>
      <Screen contentStyle={styles.content} sheetHeader={<SheetHeader
        title={log ? t('battleLogs.input.reviewTitle', 'Review battle log') : t('battleLogs.input.addLog', 'Add log')}
        onCancel={() => router.back()}
        cancelLabel={t('common.cancel', 'Cancel')}
        actionLabel={log ? t('battleLogs.notes.save', 'Save') : undefined}
        actionDisabled={!meta?.result || mutation.isPending}
        onAction={save}
      />}>
        {!log ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.section}>
            <View style={styles.hero}>
              <IconTile name="clipboard-paste" />
              <Text variant="title2" align="center">
                {t('battleLogs.input.copyFirst', 'Copy a battle log first.')}
              </Text>
              <Text variant="subhead" tone="secondary" align="center">
                {t('mobile.import.howTo', 'In Pokémon TCG Live, open a finished game, tap Export, then come back here.')}
              </Text>
            </View>

            {clipboardHasText ? (
              <Animated.View entering={FadeInDown.springify()} style={[styles.ready, { backgroundColor: colors.accentSoft }]}>
                <Icon name="sparkles" size={size.icon.sm} color={colors.accent} />
                <Text variant="footnote" weight="semibold" tone="accent">
                  {t('mobile.import.clipboardReady', "There's something on your clipboard")}
                </Text>
              </Animated.View>
            ) : null}

            {nativePaste ? (
              // UIPasteControl: pastes without the "Allow Paste" alert.
              <Clipboard.ClipboardPasteButton
                acceptedContentTypes={['plain-text']}
                displayMode="iconAndLabel"
                cornerStyle="capsule"
                backgroundColor={colors.buttonPrimary as string}
                foregroundColor={colors.onButtonPrimary as string}
                style={styles.pasteButton}
                onPress={(data) => {
                  haptics.tap();
                  accept(data.type === 'text' ? data.text : null);
                }}
              />
            ) : (
              <Button title={t('mobile.import.paste', 'Paste from clipboard')} icon={<Icon name="clipboard-paste" size={size.icon.sm} color={colors.onButtonPrimary} />} size="lg" onPress={pasteFallback} />
            )}
            {pasteError ? (
              <Text variant="footnote" tone="loss" align="center">
                {pasteError}
              </Text>
            ) : null}

            {manual ? (
              <TextField multiline value={text} onChangeText={setText} placeholder={t('battleLogs.input.placeholder', 'Paste PTCGL log here')} autoCorrect={false} autoCapitalize="none" autoFocus style={styles.editor} />
            ) : (
              <Button title={t('mobile.import.manual', 'Type or edit it instead')} variant="ghost" onPress={() => setManual(true)} />
            )}
            {isDemo ? <Button title={t('mobile.import.sample', 'Use the sample log')} variant="ghost" onPress={() => setText(DEMO_LOG)} /> : null}
          </Animated.View>
        ) : null}

        {parsed && 'error' in parsed ? (
          <Animated.View entering={FadeInDown}>
            <Card style={[styles.errorCard, { borderColor: colors.loss }]}>
              <Icon name="triangle-alert" size={size.icon.lg} color={colors.loss} />
              <View style={styles.flex}>
                <Text variant="headline">{t('battleLogs.input.parseError', "We couldn't read your battle log.")}</Text>
                <Text variant="footnote" tone="secondary">
                  {looksLikeBattleLog(text) ? t('mobile.import.cutOff', 'It looks cut off. Copy the full log from PTCGL and try again.') : t('mobile.import.notALog', "That doesn't look like a PTCGL battle log.")}
                </Text>
              </View>
              <Button title={t('mobile.common.clear', 'Clear')} variant="ghost" onPress={clear} />
            </Card>
          </Animated.View>
        ) : null}

        {log ? (
          <Animated.View entering={FadeInDown.springify().damping(18)} layout={LinearTransition} style={styles.section}>
            <Card muted style={styles.pasted}>
              <Icon name="circle-check-big" size={size.icon.lg} color={colors.win} />
              <View style={styles.flex}>
                <Text variant="headline">{names.join(' vs ')}</Text>
                <Text variant="footnote" tone="secondary">
                  {t('mobile.import.turns', '{count} turns', { count: turns })}
                </Text>
              </View>
              <Button title={t('mobile.common.clear', 'Clear')} variant="ghost" onPress={clear} />
            </Card>

            <Card style={styles.section}>
              <Text variant="overline" tone="secondary">
                {t('battleLogs.input.selectPlayer', 'Which player are you?')}
              </Text>
              <NativeSegmented<string> value={player} onChange={setPlayer} options={names.map((n) => ({ value: n, label: n }))} />
              {!player ? (
                <Text variant="footnote" tone="secondary">
                  {t('battleLogs.input.playerPreference', 'Pick your username and we will remember it next time.')}
                </Text>
              ) : null}
            </Card>

            {meta?.result ? (
              <Animated.View entering={FadeInDown.springify().damping(18)}>
                <Card style={styles.section}>
                  <View style={styles.matchup}>
                    <DeckSlot label={t('battleLogs.input.yourDeck', 'Your deck')} archetype={myDeck} onPress={() => openDeckPicker(myDeck, t('battleLogs.input.yourDeck', 'Your deck'), setMyDeck)} />
                    <View style={styles.middle}>
                      <ResultBadge result={meta.result} size="lg" />
                      <Text variant="caption" tone="secondary">
                        {meta.turn_order === '1' ? t('mobile.logs.wentFirst', 'Went first') : t('mobile.logs.wentSecond', 'Went second')}
                      </Text>
                    </View>
                    <DeckSlot label={t('battleLogs.input.opponentsDeck', "Opponent's deck")} archetype={oppDeck} onPress={() => openDeckPicker(oppDeck, t('battleLogs.input.opponentsDeck', "Opponent's deck"), setOppDeck)} />
                  </View>
                  <Text variant="caption" tone="secondary" align="center">
                    {t('mobile.import.decksDetected', 'Decks are detected from the log. Tap one to change it.')}
                  </Text>
                </Card>
              </Animated.View>
            ) : null}

            <Card>
              <ChoicePicker
                label={t('battleLogs.input.format', 'Format')}
                placeholder={t('common.selectFormat', 'Select format')}
                value={format}
                onChange={setFormat}
                options={logFormats.map((f) => ({ value: f, label: f }))}
              />
            </Card>

            {mutation.isError ? (
              <Text variant="footnote" tone="loss">
                {t('common.errorTitle', 'Uh oh! Something went wrong.')} {mutation.error.message}
              </Text>
            ) : null}
            <Button title={t('mobile.import.save', 'Save to my logs')} size="lg" disabled={!meta?.result} loading={mutation.isPending} onPress={save} />
          </Animated.View>
        ) : null}
      </Screen>
    </>
  );
}

function DeckSlot({ label, archetype, onPress }: { label: string; archetype: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('mobile.import.deckSlotA11y', '{label}: {deck}. Double tap to change.', { label, deck: archetypeLabel(archetype) || t('mobile.import.notSet', 'not set') })}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.side, { backgroundColor: pressed ? colors.surfaceMuted : 'transparent' }]}>
      {archetype ? (
        <DeckSprites archetype={archetype} size={size.sprite.lg} />
      ) : (
        <View style={[styles.unknown, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="circle-help" size={size.icon.lg} color={colors.textSecondary} />
        </View>
      )}
      <Text variant="footnote" weight="semibold" numberOfLines={1}>
        {archetype ? archetypeLabel(archetype) : t('mobile.common.unknown', 'Unknown')}
      </Text>
      <View style={styles.edit}>
        <Icon name="pencil" size={size.icon.xs} color={colors.accent} />
        <Text variant="caption" tone="accent">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: space.md },
  section: { gap: space.md },
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.lg },
  ready: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingVertical: space.sm, borderRadius: radius.pill },
  pasteButton: { height: size.control.lg, width: '100%' },
  editor: { maxHeight: size.editorMaxHeight },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: size.borderSelected },
  pasted: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  matchup: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.sm, borderRadius: radius.md },
  unknown: { width: size.sprite.lg, height: size.sprite.lg, borderRadius: size.sprite.lg / 2, alignItems: 'center', justifyContent: 'center' },
  middle: { alignItems: 'center', gap: space.xs },
  edit: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
});
