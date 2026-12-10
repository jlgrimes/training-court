import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getBattleLogMetadataFromLog,
  logFormats,
  parseBattleLog,
  samePtcglUsername,
  type BattleLog,
} from '@training-court/core';
import * as Clipboard from 'expo-clipboard';
import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { DEMO_LOG } from '@/data/demo-log';
import { useImportLog, useUserData } from '@/data/queries';
import { HeaderButton } from '@/features/header-button';
import { Screen } from '@/features/screen';
import { archetypeLabel, Button, Card, DeckSprites, haptics, ResultBadge, Segmented, space, Text, TextField, useTheme } from '@/ui';

const FORMAT_KEY = 'tc.lastLogFormat';

function parse(text: string): { log: BattleLog } | { error: string } | null {
  if (!text.trim()) return null;
  try {
    return { log: parseBattleLog(text, '', '', '', '', null) };
  } catch (e) {
    return { error: String(e instanceof Error ? e.message : e) };
  }
}

export default function ImportLogScreen() {
  const { colors } = useTheme();
  const { isDemo } = useAuth();
  const user = useUserData();
  const mutation = useImportLog();
  const [text, setText] = useState('');
  const [player, setPlayer] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [myDeck, setMyDeck] = useState('');
  const [oppDeck, setOppDeck] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(FORMAT_KEY).then((v) => v && setFormat(v)).catch(() => {});
  }, []);

  const parsed = useMemo(() => parse(text), [text]);
  const log = parsed && 'log' in parsed ? parsed.log : null;
  const names = log?.players.map((p) => p.name) ?? [];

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

  const paste = async () => {
    const value = await Clipboard.getStringAsync();
    if (value) {
      haptics.tap();
      setText(value);
    }
  };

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

  return (
    <>
      <Stack.Screen options={{ headerLeft: () => <HeaderButton sf="xmark" md="close" label="Cancel" onPress={() => router.back()} /> }} />
      <Screen>
        {!log ? (
          <>
            <Text variant="subhead" tone="secondary">
              In Pokémon TCG Live, open a finished game, tap Export, and paste the log here.
            </Text>
            <Button title="Paste from clipboard" variant="glass" onPress={paste} />
            {isDemo ? <Button title="Use the sample log" variant="ghost" onPress={() => setText(DEMO_LOG)} /> : null}
          </>
        ) : null}
        {log ? (
          <Card muted style={styles.pasted}>
            <View style={styles.flex}>
              <Text variant="headline">Log pasted</Text>
              <Text variant="footnote" tone="secondary">
                {names.join(' vs ')} · {Math.max(0, log.sections.length - 1)} turns
              </Text>
            </View>
            <Button title="Clear" variant="ghost" onPress={() => setText('')} />
          </Card>
        ) : (
          <TextField multiline value={text} onChangeText={setText} placeholder="Paste PTCGL log here" autoCorrect={false} autoCapitalize="none" style={styles.editor} />
        )}
        {parsed && 'error' in parsed ? (
          <Text variant="footnote" tone="loss">
            {parsed.error}
          </Text>
        ) : null}

        {log ? (
          <>
            <Card style={styles.section}>
              <Text variant="overline" tone="secondary">
                Which player are you?
              </Text>
              <Segmented<string> value={player ?? ''} onChange={setPlayer} options={names.map((n) => ({ value: n, label: n }))} />
            </Card>

            {meta?.result ? (
              <Card style={styles.section}>
                <View style={styles.matchup}>
                  <View style={styles.side}>
                    <DeckSprites archetype={myDeck} size={56} />
                    <Text variant="footnote" weight="600" numberOfLines={1}>
                      {archetypeLabel(myDeck)}
                    </Text>
                  </View>
                  <View style={styles.middle}>
                    <ResultBadge result={meta.result} size="lg" />
                    <Text variant="caption" tone="secondary">
                      {meta.turn_order === '1' ? 'Went first' : 'Went second'}
                    </Text>
                  </View>
                  <View style={styles.side}>
                    <DeckSprites archetype={oppDeck} size={56} />
                    <Text variant="footnote" weight="600" numberOfLines={1}>
                      {archetypeLabel(oppDeck)}
                    </Text>
                  </View>
                </View>
                <TextField label="Your deck" value={myDeck} onChangeText={setMyDeck} autoCapitalize="none" autoCorrect={false} hint="Sprite names, comma separated (e.g. dragapult,dusknoir)" />
                <TextField label="Opponent's deck" value={oppDeck} onChangeText={setOppDeck} autoCapitalize="none" autoCorrect={false} />
              </Card>
            ) : null}

            <Card style={styles.section}>
              <Text variant="overline" tone="secondary">
                Format
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {logFormats.map((f) => {
                  const selected = f === format;
                  return (
                    <Pressable
                      key={f}
                      onPress={() => {
                        haptics.tap();
                        setFormat(selected ? null : f);
                      }}
                      style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.surfaceMuted }]}>
                      <Text variant="footnote" weight="600" tone={selected ? 'onAccent' : 'primary'}>
                        {f}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Card>

            {mutation.isError ? (
              <Text variant="footnote" tone="loss">
                {mutation.error.message}
              </Text>
            ) : null}
            <Button title="Save to my logs" size="lg" disabled={!meta?.result} loading={mutation.isPending} onPress={save} />
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  pasted: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  flex: { flex: 1, gap: 2 },
  editor: { maxHeight: 260 },
  matchup: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center', gap: space.xs },
  middle: { alignItems: 'center', gap: space.xs },
  chips: { gap: space.xs },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
});
