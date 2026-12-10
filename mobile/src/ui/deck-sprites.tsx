import { capitalizeName } from '@training-court/core';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { useTheme } from './theme';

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

export function archetypeLabel(archetype: string | null | undefined, unknown = 'Unknown deck') {
  const parts = archetypeParts(archetype);
  return parts.length ? capitalizeName(parts.join(',')) : unknown;
}

/** One or two Pokémon sprites for an archetype ("dragapult,dusknoir"), overlapped. */
export function DeckSprites({ archetype, size = 40 }: { archetype: string | null | undefined; size?: number }) {
  const { colors } = useTheme();
  const parts = archetypeParts(archetype).slice(0, 2);
  if (parts.length === 0) {
    return (
      <View style={[styles.unknown, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceMuted }]}>
        <Text variant="headline" tone="tertiary" rounded>
          ?
        </Text>
      </View>
    );
  }
  return (
    <View accessibilityLabel={archetypeLabel(archetype)} style={[styles.row, { height: size, minWidth: size }]}>
      {parts.map((p, i) => (
        <Image
          key={p}
          source={{ uri: spriteUrl(p) }}
          contentFit="contain"
          transition={150}
          recyclingKey={p}
          style={{ width: size, height: size, marginLeft: i === 0 ? 0 : -size * 0.32 }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  unknown: { alignItems: 'center', justifyContent: 'center' },
});
