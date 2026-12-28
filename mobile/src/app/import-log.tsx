import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  defaultLogFormat,
  getBattleLogMetadataFromLog,
  importDeck,
  importDeckKey,
  readImportDeck,
  type ImportDeck,
  logFormats,
  parseBattleLog,
  samePtcglUsername,
  type BattleLog,
} from '@training-court/core';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useAuth } from '@/auth/auth-provider';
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
  const { userId } = useAuth();
  return userId ? <ImportLog key={userId} userId={userId} /> : null;
}

function ImportLog({ userId }: { userId: string }) {
  const { colors } = useTheme();
  const user = useUserData();
  const key = importDeckKey(userId);
  const [lock, setLock] = useState<ImportDeck | null>();
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key).then(raw => {
      if (active) setLock(readImportDeck(raw));
    }).catch(() => { if (active) setLock(null); });
    return () => { active = false; };
  }, [key]);
  const mutation = useImportLog();
  const params = useLocalSearchParams<{ log?: string }>();
  const [text, setLogText] = useState(() => (typeof params.log === 'string' ? params.log : ''));
  const [manual, setManual] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [pickedFormat, setFormat] = useState<string | null>(null);
  const [lastFormat, setLastFormat] = useState<string | null>(null);
  const [myOverride, setMyDeck] = useState<string | null>(null);
  const [oppOverride, setOppDeck] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(FORMAT_KEY).then(setLastFormat).catch(() => {});
  }, []);

  const parsed = useMemo(() => parse(text), [text]);
  const log = parsed && 'log' in parsed ? parsed.log : null;
  const names = useMemo(() => log?.players.map((p) => p.name) ?? [], [log]);

  // Keep only explicit choices in state so a late profile load cannot overwrite a selection.
  const player = selectedPlayer ?? names.find((name) => samePtcglUsername(name, user.data?.live_screen_name)) ?? null;
  const meta = log && player ? getBattleLogMetadataFromLog(log, player) : null;
  const myDeck = myOverride ?? importDeck(meta?.archetype ?? null, lock ?? null).archetype;
  function remember(value: string | null) {
    const next = value === null ? null : { archetype: value, decklistId: null };
    setLock(next);
    const write = next ? AsyncStorage.setItem(key, JSON.stringify(next)) : AsyncStorage.removeItem(key);
    void write.catch(() => haptics.error());
  }
  function editDeck(value: string) {
    setMyDeck(value);
    if (lock) remember(value);
  }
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
    if (lock === undefined || !log || !player || !meta?.result || !meta.turn_order) return;
    try {
      const res = await mutation.mutateAsync({
        log: text,
        playerName: player,
        locked: !!lock,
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
        actionLabel={!log ? undefined : mutation.isPending ? t('mobile.common.saving', 'Saving…') : t('battleLogs.notes.save', 'Save')}
        actionDisabled={lock === undefined || !meta?.result || mutation.isPending}
        onAction={save}
      />}>
        {!log ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.section}>
            <View style={styles.hero}>
              <IconTile name="clipboard-paste" />
              <Text variant="subhead" tone="secondary" align="center">
                {t('mobile.import.howTo', 'Export a game in PTCG Live, then paste it.')}
              </Text>
            </View>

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
              <Button title={t('mobile.import.paste', 'Paste')} icon={<Icon name="clipboard-paste" size={size.icon.sm} color={colors.onButtonPrimary} />} size="lg" onPress={pasteFallback} />
            )}
            {pasteError ? (
              <Text variant="footnote" tone="loss" align="center">
                {pasteError}
              </Text>
            ) : null}

            {manual ? (
              <TextField multiline value={text} onChangeText={setText} placeholder={t('battleLogs.input.placeholder', 'Paste PTCGL log here')} autoCorrect={false} autoCapitalize="none" autoFocus style={styles.editor} />
            ) : (
              <Button title={t('mobile.import.manual', 'Enter manually')} variant="ghost" onPress={() => setManual(true)} />
            )}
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
            </Card>

            {meta?.result && lock !== undefined ? (
              <Animated.View entering={FadeInDown.springify().damping(18)}>
                <Card style={styles.section}>
                  <View style={styles.matchup}>
                    <DeckSlot
                      label={t('battleLogs.input.yourDeck', 'Your deck')}
                      archetype={myDeck}
                      onPress={() => openDeckPicker(myDeck, t('battleLogs.input.yourDeck', 'Your deck'), editDeck)}
                      locked={!!lock}
                      onToggle={() => {
                        setMyDeck(myDeck);
                        remember(lock ? null : myDeck);
                      }}
                    />
                    <View style={styles.middle}>
                      <ResultBadge result={meta.result} size="lg" />
                      <Text variant="caption" tone="secondary">
                        {meta.turn_order === '1' ? t('mobile.logs.wentFirst', 'Went first') : t('mobile.logs.wentSecond', 'Went second')}
                      </Text>
                    </View>
                    <DeckSlot label={t('battleLogs.input.opponentsDeck', "Opponent's deck")} archetype={oppDeck} onPress={() => openDeckPicker(oppDeck, t('battleLogs.input.opponentsDeck', "Opponent's deck"), setOppDeck)} />
                  </View>
                </Card>
              </Animated.View>
            ) : null}

            <Card>
              <ChoicePicker
                label={t('battleLogs.input.format', 'Format')}
                placeholder={t('mobile.common.none', 'None')}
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
          </Animated.View>
        ) : null}
      </Screen>
    </>
  );
}

function DeckSlot({ label, archetype, onPress, locked, onToggle }: {
  label: string; archetype: string; onPress: () => void; locked?: boolean; onToggle?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.side}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('mobile.import.deckSlotA11y', '{label}: {deck}. Double tap to change.', { label, deck: archetypeLabel(archetype) || t('mobile.import.notSet', 'not set') })}
        onPress={() => {
          haptics.tap();
          onPress();
        }}
        style={({ pressed }) => [styles.sprites, { backgroundColor: pressed ? colors.surfaceMuted : 'transparent' }]}>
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
      </Pressable>
      <View style={styles.edit}>
        <Pressable onPress={onPress} accessible={false} style={[styles.edit, { flexShrink: 1 }]}>
          <Icon name="pencil" size={size.icon.xs} color={colors.accent} />
          <Text variant="caption" tone="accent" style={{ flexShrink: 1 }}>
            {label}
          </Text>
        </Pressable>
        {onToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={locked ? t('battleLogs.input.unlock', 'Unlock this deck') : t('battleLogs.input.lock', 'Lock this deck')}
            accessibilityState={{ selected: locked }}
            disabled={!locked && !archetype.trim()}
            hitSlop={8}
            onPress={onToggle}
            style={styles.lock}>
            <View style={[styles.shackle, { borderColor: colors.textSecondary }, !locked && styles.open]} />
            <View style={[styles.body, { borderColor: colors.textSecondary }]} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: space.md },
  section: { gap: space.md },
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.lg },
  pasteButton: { height: size.control.lg, width: '100%' },
  editor: { maxHeight: size.editorMaxHeight },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: size.borderSelected },
  pasted: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  matchup: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center', paddingVertical: space.sm },
  sprites: { alignItems: 'center', gap: space.xs, borderRadius: radius.md, width: '100%' },
  lock: { width: size.icon.lg, height: size.icon.lg, alignItems: 'center', justifyContent: 'center' },
  shackle: { width: 8, height: 6, borderWidth: 1.5, borderBottomWidth: 0, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  open: { transform: [{ translateX: 3 }, { rotate: '25deg' }] },
  body: { width: 13, height: 9, borderWidth: 1.5, borderRadius: 2 },
  unknown: { width: size.sprite.lg, height: size.sprite.lg, borderRadius: size.sprite.lg / 2, alignItems: 'center', justifyContent: 'center' },
  middle: { alignItems: 'center', gap: space.xs },
  edit: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, minHeight: size.icon.lg, maxWidth: '100%' },
});
