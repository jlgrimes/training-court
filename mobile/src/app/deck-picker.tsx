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
import { archetypeLabel, archetypeParts, Card, DeckSprites, haptics, Icon, layout, ListRow, PixelSprite, radius, SectionHeader, size, space, spriteUrl, Text, TextField, useTheme } from '@/ui';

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
        <SheetHeader title={params.title ?? t('battleLogs.input.yourDeck', 'Your deck')} onCancel={() => router.back()} actionLabel={t('mobile.common.done', 'Done')} onAction={() => done()} />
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
                          <PixelSprite uri={spriteUrl(name)} size={size.sprite.lg} />
                        </Animated.View>
                        <Text variant="caption" weight="semibold" numberOfLines={1}>
                          {archetypeLabel(name)}
                        </Text>
                        <View style={[styles.remove, { backgroundColor: colors.surface }]}>
                          <Icon sf="xmark" md="close" size={size.icon.xs} color={colors.textSecondary} />
                        </View>
                      </Pressable>
                    ) : (
                      <Icon sf="plus" md="add" size={size.icon.lg} color={colors.textSecondary} />
                    )}
                  </Animated.View>
                );
              })}
            </View>
            <TextField value={query} onChangeText={setQuery} placeholder={t('mobile.deck.search', 'Search Pokémon (e.g. Dragapult)')} autoCapitalize="none" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
            {!query && recent.length ? (
              <View>
                <SectionHeader title={t('mobile.deck.recent', 'Your recent decks')} />
                <Card padded={false}>
                  {recent.map((a, i) => (
                    <ListRow key={a} leading={<DeckSprites archetype={a} size={size.sprite.sm} fixed />} label={archetypeLabel(a)} onPress={() => done(a)} last={i === recent.length - 1} />
                  ))}
                </Card>
              </View>
            ) : null}
            {query && pokedex.isError ? (
              <Text variant="footnote" tone="loss">
                {t('mobile.deck.pokedexError', "Couldn't load the Pokémon list. Check your connection.")}
              </Text>
            ) : null}
            {query && pokedex.data && !results.length ? (
              <Text variant="footnote" tone="secondary">
                {t('mobile.deck.noMatch', 'No Pokémon match "{query}".', { query })}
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
              <PixelSprite uri={spriteUrl(item)} size={size.deckCell} />
              <Text variant="caption" numberOfLines={1} align="center">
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
  list: { paddingHorizontal: layout.gutter, paddingBottom: layout.sheetBottomClearance, gap: space.sm },
  header: { gap: space.md, paddingBottom: space.sm },
  slots: { flexDirection: 'row', gap: space.md, justifyContent: 'center', paddingTop: space.sm },
  slot: { width: size.deckSlot, height: size.deckSlot, borderRadius: radius.lg, borderWidth: size.borderSelected, alignItems: 'center', justifyContent: 'center' },
  slotInner: { alignItems: 'center', gap: space.xs, width: '100%', height: '100%', justifyContent: 'center' },
  remove: { position: 'absolute', top: space.sm, right: space.sm, width: size.badge.chip, height: size.badge.chip, borderRadius: size.badge.chip / 2, alignItems: 'center', justifyContent: 'center' },
  row: { gap: space.sm },
  cell: { flex: 1, maxWidth: '25%', aspectRatio: 0.85, borderRadius: radius.md, borderWidth: size.borderSelected, alignItems: 'center', justifyContent: 'center', padding: space.xs, gap: space.xxs },
});
