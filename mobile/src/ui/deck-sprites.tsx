import { capitalizeName } from '@training-court/core';
import { StyleSheet, View } from 'react-native';

import { PixelSprite } from './pixel-sprite';
import { Text } from './text';
import { useTheme } from './theme';
import { t } from '@/i18n';

const CUSTOM_SPRITES: Record<string, string> = {
  'crushing-hammer': 'https://www.trainingcourt.app/assets/sprites/crushing-hammer.png',
};

/** Same Limitless sprite URLs as the web app. */
export function spriteUrl(name: string) {
  const normalized = name.toLowerCase().trim().replace(/\s+/g, '-');
  return CUSTOM_SPRITES[normalized] ?? `https://r2.limitlesstcg.net/pokemon/gen9/${normalized}.png`;
}

export const archetypeParts = (archetype: string | null | undefined) =>
  (archetype ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

export function archetypeLabel(archetype: string | null | undefined, unknown = t('mobile.deck.unknown', 'Unknown deck')) {
  const parts = archetypeParts(archetype);
  return parts.length ? capitalizeName(parts.join(',')) : unknown;
}

/** Archetype as separate Pokémon names (["Raging Bolt", "Ogerpon"]) so lists can put each on its own line. */
export const archetypeNames = (archetype: string | null | undefined) => archetypeParts(archetype).map((p) => capitalizeName(p));

/** One sprite size for every list row (logs, tournaments, rounds) so icons match everywhere. */
export const ROW_SPRITE = 44;

/** Overlap between the two sprites of a two-Pokémon deck, as a fraction of the sprite size. */
const OVERLAP = 0.3;

/** Width of a two-sprite pair, so list rows can reserve it and keep their titles on one left edge. */
export const deckSpritesWidth = (size: number) => size * (2 - OVERLAP);

/**
 * One or two crisp pixel sprites for an archetype ("dragapult,dusknoir"), overlapped.
 * 'fixed' reserves the width of a pair and centers what's there, for aligned list rows.
 */
export function DeckSprites({ archetype, size, fixed, overlap = OVERLAP }: { archetype: string | null | undefined; size: number; fixed?: boolean; /** Overlap between the two sprites, as a fraction of the size (default 0.3). */ overlap?: number }) {
  const { colors } = useTheme();
  const parts = archetypeParts(archetype).slice(0, 2);
  if (parts.length === 0) {
    const dot = (
      <View style={[styles.unknown, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceMuted }]}>
        <Text variant="headline" tone="tertiary">
          ?
        </Text>
      </View>
    );
    return fixed ? <View style={[styles.row, styles.center, { width: deckSpritesWidth(size), height: size }]}>{dot}</View> : dot;
  }
  return (
    <View accessibilityLabel={archetypeLabel(archetype)} style={[styles.row, { height: size, minWidth: size }, fixed && [styles.center, { width: deckSpritesWidth(size) }]]}>
      {parts.map((p, i) => (
        <PixelSprite key={p} uri={spriteUrl(p)} size={size} style={i === 0 ? undefined : { marginLeft: -size * overlap }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { justifyContent: 'center' },
  unknown: { alignItems: 'center', justifyContent: 'center' },
});
