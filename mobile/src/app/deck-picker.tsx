import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useLogs } from '@/data/queries';
import { resolveDeckPicker } from '@/features/deck-picker/store';
import { normalizeQuery, usePokedex } from '@/features/deck-picker/pokedex';
import { SheetHeader } from '@/features/sheet-header';
import { t } from '@/i18n';
import { archetypeLabel, archetypeParts, DeckSprites, haptics, Icon, radius, space, spriteUrl, Text, TextField, useTheme } from '@/ui';

const MAX_SPRITES = 2;

export default function DeckPickerScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ initial?: string; title?: string }>();
  const [picked, setPicked] = useState<string[]>(() => archetypeParts(params.initial ?? '').slice(0, MAX_SPRITES));
  const [query, setQuery] = useState('');
  const pokedex = usePokedex();
  const logs = useLogs();

  // The user's own decks first: the fastest path for the 90% case.
  const recent = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of logs.data ?? []) {
      for (const a of [l.archetype, l.opp_archetype]) if (a) counts.set(a, (counts.get(a) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a]) => a);
  }, [logs.data]);

  const results = useMemo(() => {
    const q = normalizeQuery(query);
    if (!q || !pokedex.data) return [];
    const starts = pokedex.data.filter((n) => n.startsWith(q));
    const contains = pokedex.data.filter((n) => !n.startsWith(q) && n.includes(q));
    return [...starts, ...contains].slice(0, 60);
  }, [query, pokedex.data]);

  const toggle = (name: string) => {
    setPicked((prev) => {
      if (prev.includes(name)) return prev.filter((p) => p !== name);
      if (prev.length >= MAX_SPRITES) {
        haptics.error();
        return prev;
      }
      haptics.tap();
      return [...prev, name];
    });
  };

  const done = (value = picked.join(',')) => {
    haptics.success();
    resolveDeckPicker(value);
    router.back();
  };

  return (
    <>
      <View collapsable={false} style={{ backgroundColor: colors.background }}>
        <SheetHeader title={params.title ?? t('battleLogs.input.yourDeck', 'Your deck')} onCancel={() => router.back()} actionLabel="Done" onAction={() => done()} />
      </View>
      <SafeAreaView edges={['left', 'right']} style={styles.flex}>
      <FlatList
        data={results}
        keyExtractor={(n) => n}
        numColumns={4}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.slots}>
              {Array.from({ length: MAX_SPRITES }, (_, i) => {
                const name = picked[i];
                return (
                  <Animated.View key={i} layout={LinearTransition} style={[styles.slot, { backgroundColor: colors.surfaceMuted, borderColor: name ? colors.accent : colors.border }]}>
                    {name ? (
                      <Pressable accessibilityLabel={`Remove ${name}`} onPress={() => toggle(name)} style={styles.slotInner}>
                        <Animated.View entering={FadeIn} exiting={FadeOut}>
                          <Image source={{ uri: spriteUrl(name) }} style={styles.slotSprite} contentFit="contain" />
                        </Animated.View>
                        <Text variant="caption" weight="600" numberOfLines={1}>
                          {archetypeLabel(name)}
                        </Text>
                        <View style={[styles.remove, { backgroundColor: colors.surface }]}>
                          <Icon sf="xmark" md="close" size={10} color={colors.textSecondary} />
                        </View>
                      </Pressable>
                    ) : (
                      <Icon sf="plus" md="add" size={22} color={colors.textSecondary} />
                    )}
                  </Animated.View>
                );
              })}
            </View>
            <TextField value={query} onChangeText={setQuery} placeholder="Search Pokémon (e.g. Dragapult)" autoCapitalize="none" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
            {!query && recent.length ? (
              <View style={styles.recent}>
                <Text variant="overline" tone="secondary">
                  Your recent decks
                </Text>
                {recent.map((a) => (
                  <Pressable key={a} onPress={() => done(a)} style={({ pressed }) => [styles.recentRow, { backgroundColor: pressed ? colors.surfaceMuted : colors.surface }]}>
                    <DeckSprites archetype={a} size={36} />
                    <Text variant="body" weight="600" style={styles.flex} numberOfLines={1}>
                      {archetypeLabel(a)}
                    </Text>
                    <Icon sf="chevron.right" md="chevron_right" size={14} color={colors.textSecondary} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            {query && pokedex.isError ? (
              <Text variant="footnote" tone="loss">
                Couldn't load the Pokémon list. Check your connection.
              </Text>
            ) : null}
            {query && pokedex.data && !results.length ? (
              <Text variant="footnote" tone="secondary">
                No Pokémon match "{query}".
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const selected = picked.includes(item);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => toggle(item)}
              style={[styles.cell, { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : 'transparent' }]}>
              <Image source={{ uri: spriteUrl(item) }} style={styles.cellSprite} contentFit="contain" recyclingKey={item} transition={120} />
              <Text variant="caption" numberOfLines={1} style={styles.center}>
                {archetypeLabel(item)}
              </Text>
            </Pressable>
          );
        }}
      />
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: space.lg, paddingBottom: 60, gap: space.sm },
  header: { gap: space.md, paddingBottom: space.sm },
  slots: { flexDirection: 'row', gap: space.md, justifyContent: 'center', paddingTop: space.sm },
  slot: { width: 110, height: 110, borderRadius: radius.lg, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  slotInner: { alignItems: 'center', gap: space.xs, width: '100%', height: '100%', justifyContent: 'center' },
  slotSprite: { width: 64, height: 64 },
  remove: { position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  recent: { gap: space.xs },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, borderRadius: radius.md },
  row: { gap: space.sm },
  cell: { flex: 1, maxWidth: '25%', aspectRatio: 0.85, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', padding: space.xs, gap: 2 },
  cellSprite: { width: 48, height: 48 },
  center: { textAlign: 'center' },
});
