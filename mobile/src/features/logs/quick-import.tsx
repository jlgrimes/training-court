import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultLogFormat, getBattleLogMetadataFromLog, importDeck, importDeckKey, readImportDeck, parseBattleLog, samePtcglUsername } from '@training-court/core';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, ZoomIn, FadeInUp } from 'react-native-reanimated';

import { useAuth } from '@/auth/auth-provider';
import { DEMO_LOG } from '@/data/demo-log';
import { useImportLog, useUserData } from '@/data/queries';
import { t } from '@/i18n';
import { archetypeLabel, Button, DeckSprites, GlassSurface, hairline, haptics, Icon, radius, ResultBadge, size, space, Text, useTheme } from '@/ui';

export const FORMAT_KEY = 'tc.lastLogFormat';

type Saved = { id: string; result: string; oppArchetype: string | null };

/** Open the paste sheet (only used when the clipboard has no log we can save on our own). */
const openSheet = (log?: string) => router.push(log ? { pathname: '/import-log', params: { log } } : '/import-log');

/**
 * One-tap import: clipboard -> parse -> save, with the same defaults the website uses
 * (player lock or detection, you = your saved PTCGL username, format = defaultLogFormat: the current
 * Standard rotation unless you last picked Expanded).
 */
export function useQuickImport() {
  const { isDemo, userId } = useAuth();
  const user = useUserData();
  const mutation = useImportLog();
  const [saved, setSaved] = useState<Saved | null>(null);

  const run = useCallback(
    async (input: string | null | undefined) => {
      // Dev demo mode only (simulators can't reliably fill the pasteboard): fall back to the sample log.
      const text = !input?.trim() && isDemo ? DEMO_LOG : input;
      if (!text?.trim()) {
        haptics.error();
        return openSheet();
      }
      let log;
      try {
        log = parseBattleLog(text, '', '', '', '', null);
      } catch {
        log = null;
      }
      if (!log || log.players.length < 2) {
        haptics.error();
        return openSheet(text);
      }
      const me = log.players.find((p) => samePtcglUsername(p.name, user.data?.live_screen_name));
      const meta = me ? getBattleLogMetadataFromLog(log, me.name) : null;
      // First import (we don't know your PTCGL name yet) or an unfinished game: let the sheet ask.
      if (!me || !meta?.result || !meta.turn_order) return openSheet(text);

      haptics.tap();
      try {
        const [lastFormat, raw] = await Promise.all([
          AsyncStorage.getItem(FORMAT_KEY).catch(() => null),
          userId ? AsyncStorage.getItem(importDeckKey(userId)).catch(() => null) : null,
        ]);
        const lock = readImportDeck(raw);
        const format = defaultLogFormat(lastFormat);
        const res = await mutation.mutateAsync({
          log: text,
          playerName: me.name,
          archetype: importDeck(meta.archetype, lock).archetype.trim() || null,
          locked: !!lock,
          oppArchetype: meta.opp_archetype ?? null,
          turnOrder: meta.turn_order as '1' | '2',
          result: meta.result as 'W' | 'L',
          format,
        });
        haptics.success();
        setSaved({ id: res.id, result: meta.result, oppArchetype: meta.opp_archetype ?? null });
      } catch {
        haptics.error();
      }
    },
    [isDemo, mutation, user.data?.live_screen_name, userId],
  );

  const fromClipboard = useCallback(async () => run(await Clipboard.getStringAsync().catch(() => '')), [run]);

  return { run, fromClipboard, pending: mutation.isPending, error: mutation.isError ? mutation.error.message : null, saved, dismiss: () => setSaved(null) };
}

/** The one import button. On iOS it's the system paste control, so there's no "Allow Paste" prompt. */
export function ImportButton({ quick, hint }: { quick: ReturnType<typeof useQuickImport>; hint?: boolean }) {
  const { colors } = useTheme();
  if (quick.pending) {
    return (
      <GlassSurface style={styles.pending}>
        <ActivityIndicator color={colors.accent} />
        <Text variant="headline">{t('mobile.import.saving', 'Saving battle log…')}</Text>
      </GlassSurface>
    );
  }
  if (Platform.OS === 'ios' && Clipboard.isPasteButtonAvailable) {
    return (
      <View style={styles.wrap}>
        <Clipboard.ClipboardPasteButton
          acceptedContentTypes={['plain-text']}
          displayMode="iconAndLabel"
          cornerStyle="capsule"
          backgroundColor={colors.buttonPrimary as string}
          foregroundColor={colors.onButtonPrimary as string}
          style={styles.paste}
          onPress={(data) => void quick.run(data.type === 'text' ? data.text : null)}
        />
        {hint ? (
          <Text variant="footnote" tone="secondary" align="center">
            {t('mobile.import.hintPaste', "Export a game in PTCG Live, then tap Paste. It's saved instantly.")}
          </Text>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.wrap}>
      <Button title={t('mobile.import.fromClipboard', 'Import from clipboard')} size="lg" icon={<Icon name="clipboard-paste" size={size.icon.sm} color={colors.onButtonPrimary} />} onPress={() => void quick.fromClipboard()} />
      {hint ? (
        <Text variant="footnote" tone="secondary" align="center">
          {t('mobile.import.hintImport', "Export a game in PTCG Live, then tap import. It's saved instantly.")}
        </Text>
      ) : null}
    </View>
  );
}

/** Success toast: springs in with the result, tap to open the log, fades away on its own. */
export function SavedToast({ quick }: { quick: ReturnType<typeof useQuickImport> }) {
  const { colors } = useTheme();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { saved, dismiss } = quick;
  useEffect(() => {
    if (!saved) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(dismiss, 4000);
    return () => clearTimeout(timer.current);
  }, [saved, dismiss]);
  if (!saved) return null;
  return (
    <Animated.View key={saved.id} entering={FadeInUp.springify().damping(14)} exiting={FadeOutUp}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('mobile.import.savedA11y', 'Battle log saved. Open it.')}
        onPress={() => {
          dismiss();
          router.push({ pathname: '/logs/[id]', params: { id: saved.id } });
        }}>
        <GlassSurface style={[styles.toast, { borderColor: colors.win }]}>
          <Animated.View entering={ZoomIn.delay(120).springify()}>
            <Icon name="circle-check-big" size={size.icon.xl} color={colors.win} />
          </Animated.View>
          <View style={styles.flex}>
            <Text variant="headline">{t('battleLogs.input.importSuccess', 'Battle log imported.')}</Text>
            <Text variant="footnote" tone="secondary" numberOfLines={1}>
              {t('mobile.import.savedSubtitle', 'vs {deck} · Tap to view', { deck: archetypeLabel(saved.oppArchetype) })}
            </Text>
          </View>
          <DeckSprites archetype={saved.oppArchetype} size={size.sprite.sm} />
          <ResultBadge result={saved.result} />
        </GlassSurface>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  paste: { height: size.control.lg, width: '100%' },
  pending: { height: size.control.lg, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: hairline },
  flex: { flex: 1, gap: space.xxs },
});
