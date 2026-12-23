import { capitalizeName } from '@training-court/core';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PixelSprite } from './pixel-sprite';
import { Text } from './text';
import { useTheme } from './theme';
import { t } from '@/i18n';

const CUSTOM_SPRITES: Record<string, string> = {
  'crushing-hammer': 'https://www.trainingcourt.app/assets/sprites/crushing-hammer.png',
};

const LIMITLESS_SPRITES = 'https://r2.limitlesstcg.net/pokemon/gen9/';

/** Same Limitless sprite URLs as the web app. */
export function spriteUrl(name: string) {
  const normalized = name.toLowerCase().trim().replace(/\s+/g, '-');
  return CUSTOM_SPRITES[normalized] ?? `${LIMITLESS_SPRITES}${normalized}.png`;
}

// Limitless lists new Mega forms in its Pokédex (so the deck picker offers them) before it has a sprite for them:
// zeraora-mega, golurk-mega, absol-mega-z, ... return 404. The base form's sprite is the closest match.
const MEGA_SUFFIX = /-mega(?:-[xyz])?$/;

/** The sprite to try when `url` fails to load (same rule as the website's spriteFallbackUrl), or undefined. */
export function spriteFallbackUrl(url: string): string | undefined {
  if (!url.startsWith(LIMITLESS_SPRITES)) return undefined;
  const name = url.slice(LIMITLESS_SPRITES.length).replace(/\.png$/, '');
  const base = name.replace(MEGA_SUFFIX, '');
  return base && base !== name ? spriteUrl(base) : undefined;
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

/** The '?' dot shown for an unknown deck or a Pokémon with no sprite. */
function UnknownSprite({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.unknown, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceMuted }, style]}>
      <Text variant="headline" tone="tertiary" style={size > 60 ? { fontSize: size * 0.45, lineHeight: size * 0.55 } : undefined}>
        ?
      </Text>
    </View>
  );
}

/**
 * One Pokémon's sprite. When it can't be loaded it falls back (a missing Mega shows its base form) and,
 * with nothing left to try, shows the '?' dot instead of an empty gap.
 */
export function PokemonSprite({ name, size, style }: { name: string; size: number; style?: StyleProp<ViewStyle> }) {
  const [failed, setFailed] = useState<{ name: string; uris: string[] }>({ name, uris: [] });
  const tried = failed.name === name ? failed.uris : [];
  let uri: string | undefined = spriteUrl(name);
  while (uri && tried.includes(uri)) uri = spriteFallbackUrl(uri);
  if (!uri) return <UnknownSprite size={size} style={style} />;
  const current = uri;
  return (
    <PixelSprite
      key={current}
      uri={current}
      size={size}
      style={style}
      onError={() => setFailed((prev) => ({ name, uris: [...(prev.name === name ? prev.uris : []), current] }))}
    />
  );
}

/**
 * One or two crisp pixel sprites for an archetype ("dragapult,dusknoir"), overlapped.
 * 'fixed' reserves the width of a pair and centers what's there, for aligned list rows.
 */
export function DeckSprites({ archetype, size, fixed, overlap = OVERLAP }: { archetype: string | null | undefined; size: number; fixed?: boolean; /** Overlap between the two sprites, as a fraction of the size (default 0.3). */ overlap?: number }) {
  const parts = archetypeParts(archetype).slice(0, 2);
  if (parts.length === 0) {
    const dot = <UnknownSprite size={size} />;
    return fixed ? <View style={[styles.row, styles.center, { width: deckSpritesWidth(size), height: size }]}>{dot}</View> : dot;
  }
  return (
    <View accessibilityLabel={archetypeLabel(archetype)} style={[styles.row, { height: size, minWidth: size }, fixed && [styles.center, { width: deckSpritesWidth(size) }]]}>
      {parts.map((p, i) => (
        <PokemonSprite key={p} name={p} size={size} style={i === 0 ? undefined : { marginLeft: -size * overlap }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { justifyContent: 'center' },
  unknown: { alignItems: 'center', justifyContent: 'center' },
});
