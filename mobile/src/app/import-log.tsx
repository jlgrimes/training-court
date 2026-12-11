import AsyncStorage from '@react-native-async-storage/async-storage';
import {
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
  NativeSegmented,
  radius,
  ResultBadge,
  space,
  Text,
  TextField,
  useTheme,
} from '@/ui';

const FORMAT_KEY = 'tc.lastLogFormat';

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
  const [text, setText] = useState(() => (typeof params.log === 'string' ? params.log : ''));
  const [manual, setManual] = useState(false);
  const [clipboardHasText, setClipboardHasText] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [player, setPlayer] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [myDeck, setMyDeck] = useState('');
  const [oppDeck, setOppDeck] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(FORMAT_KEY).then((v) => v && setFormat(v)).catch(() => {});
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

  // Default "which one is you" from the saved PTCGL username, like the website.
  useEffect(() => {
    if (!log) return setPlayer(null);
    const saved = user.data?.live_screen_name;
    setPlayer(log.players.find((p) => samePtcglUsername(p.name, saved))?.name ?? null);
  }, [log, user.data?.live_screen_name]);

  const meta = log && player ? getBattleLogMetadataFromLog(log, player) : null;
  useEffect(() => {
    setMyDeck(meta?.archetype ?? '');
    setOppDeck(meta?.opp_archetype ?? '');
  }, [meta?.archetype, meta?.opp_archetype]);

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
      if (format) void AsyncStorage.setItem(FORMAT_KEY, format);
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
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Screen contentStyle={styles.content} sheetHeader={<SheetHeader
        title={log ? t('battleLogs.input.reviewTitle', 'Review battle log') : t('battleLogs.input.addLog', 'Add log')}
        onCancel={() => router.back()}
        cancelLabel={t('common.cancel', 'Cancel')}
        actionLabel={log ? 'Save' : undefined}
        actionDisabled={!meta?.result || mutation.isPending}
        onAction={save}
      />}>
        {!log ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.section}>
            <View style={styles.hero}>
              <View style={[styles.heroIcon, { backgroundColor: colors.accentSoft }]}>
                <Icon sf="doc.on.clipboard" md="content_paste" size={30} color={colors.accent} />
              </View>
              <Text variant="title2" style={styles.center}>
                {t('battleLogs.input.copyFirst', 'Copy a battle log first.')}
              </Text>
              <Text variant="subhead" tone="secondary" style={styles.center}>
                In Pokémon TCG Live, open a finished game, tap Export, then come back here.
              </Text>
            </View>

            {clipboardHasText ? (
              <Animated.View entering={FadeInDown.springify()} style={[styles.ready, { backgroundColor: colors.accentSoft }]}>
                <Icon sf="sparkles" md="auto_awesome" size={16} color={colors.accent} />
                <Text variant="footnote" weight="600" style={{ color: colors.accent }}>
                  There's something on your clipboard
                </Text>
              </Animated.View>
            ) : null}

            {nativePaste ? (
              // UIPasteControl: pastes without the "Allow Paste" alert.
              <Clipboard.ClipboardPasteButton
                acceptedContentTypes={['plain-text']}
                displayMode="iconAndLabel"
                cornerStyle="capsule"
                backgroundColor={colors.accent as string}
                foregroundColor="#FFFFFF"
                style={styles.pasteButton}
                onPress={(data) => {
                  haptics.tap();
                  accept(data.type === 'text' ? data.text : null);
                }}
              />
            ) : (
              <Button title="Paste from clipboard" icon={<Icon sf="doc.on.clipboard" md="content_paste" size={18} color={colors.onAccent} />} size="lg" onPress={pasteFallback} />
            )}
            {pasteError ? (
              <Text variant="footnote" tone="loss" style={styles.center}>
                {pasteError}
              </Text>
            ) : null}

            {manual ? (
              <TextField multiline value={text} onChangeText={setText} placeholder={t('battleLogs.input.placeholder', 'Paste PTCGL log here')} autoCorrect={false} autoCapitalize="none" autoFocus style={styles.editor} />
            ) : (
              <Button title="Type or edit it instead" variant="ghost" onPress={() => setManual(true)} />
            )}
            {isDemo ? <Button title="Use the sample log" variant="ghost" onPress={() => setText(DEMO_LOG)} /> : null}
          </Animated.View>
        ) : null}

        {parsed && 'error' in parsed ? (
          <Animated.View entering={FadeInDown}>
            <Card style={[styles.errorCard, { borderColor: colors.loss }]}>
              <Icon sf="exclamationmark.triangle.fill" md="warning" size={22} color={colors.loss} />
              <View style={styles.flex}>
                <Text variant="headline">{t('battleLogs.input.parseError', "We couldn't read your battle log.")}</Text>
                <Text variant="footnote" tone="secondary">
                  {looksLikeBattleLog(text) ? 'It looks cut off. Copy the full log from PTCGL and try again.' : "That doesn't look like a PTCGL battle log."}
                </Text>
              </View>
              <Button title="Clear" variant="ghost" onPress={clear} />
            </Card>
          </Animated.View>
        ) : null}

        {log ? (
          <Animated.View entering={FadeInDown.springify().damping(18)} layout={LinearTransition} style={styles.section}>
            <Card muted style={styles.pasted}>
              <Icon sf="checkmark.circle.fill" md="check_circle" size={22} color={colors.win} />
              <View style={styles.flex}>
                <Text variant="headline">{names.join(' vs ')}</Text>
                <Text variant="footnote" tone="secondary">
                  {turns} turns
                </Text>
              </View>
              <Button title="Clear" variant="ghost" onPress={clear} />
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
                        {meta.turn_order === '1' ? 'Went first' : 'Went second'}
                      </Text>
                    </View>
                    <DeckSlot label={t('battleLogs.input.opponentsDeck', "Opponent's deck")} archetype={oppDeck} onPress={() => openDeckPicker(oppDeck, t('battleLogs.input.opponentsDeck', "Opponent's deck"), setOppDeck)} />
                  </View>
                  <Text variant="caption" tone="secondary" style={styles.center}>
                    Decks are detected from the log. Tap one to change it.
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
            <Button title="Save to my logs" size="lg" disabled={!meta?.result} loading={mutation.isPending} onPress={save} />
          </Animated.View>
        ) : null}
      </Screen>
    </View>
  );
}

function DeckSlot({ label, archetype, onPress }: { label: string; archetype: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${archetypeLabel(archetype) || 'not set'}. Double tap to change.`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.side, { backgroundColor: pressed ? colors.surfaceMuted : 'transparent' }]}>
      {archetype ? (
        <DeckSprites archetype={archetype} size={56} />
      ) : (
        <View style={[styles.unknown, { backgroundColor: colors.surfaceMuted }]}>
          <Icon sf="questionmark" md="help" size={22} color={colors.textSecondary} />
        </View>
      )}
      <Text variant="footnote" weight="600" numberOfLines={1}>
        {archetype ? archetypeLabel(archetype) : 'Unknown'}
      </Text>
      <View style={styles.edit}>
        <Icon sf="pencil" md="edit" size={11} color={colors.accent} />
        <Text variant="caption" style={{ color: colors.accent }}>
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
  heroIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  center: { textAlign: 'center' },
  ready: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingVertical: space.sm, borderRadius: radius.pill },
  pasteButton: { height: 52, width: '100%' },
  editor: { maxHeight: 220 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1 },
  pasted: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  matchup: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.sm, borderRadius: radius.md },
  unknown: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  middle: { alignItems: 'center', gap: space.xs },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
