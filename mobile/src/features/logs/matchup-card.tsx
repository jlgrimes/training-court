import type { BattleLog } from '@training-court/core';
import { StyleSheet, View } from 'react-native';

import { archetypeLabel, archetypeNames, DeckSprites, ResultBadge, size, space, Text } from '@/ui';
import { t } from '@/i18n';

import { resultWord } from './log-card';

/** Deck name with each Pokémon on its own line, so narrow columns never break a name mid-word. */
export function DeckName({ archetype, align = 'center', variant = 'headline' }: { archetype: string | null | undefined; align?: 'left' | 'right' | 'center'; variant?: 'headline' | 'subhead' | 'footnote' }) {
  const names = archetypeNames(archetype);
  return (
    <View style={{ alignItems: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start', alignSelf: 'stretch' }}>
      {(names.length ? names : [t('mobile.deck.unknown', 'Unknown deck')]).slice(0, 2).map((n) => (
        <Text key={n} variant={variant} weight={variant === 'headline' ? undefined : 'semibold'} align={align} numberOfLines={1}>
          {n}
        </Text>
      ))}
    </View>
  );
}

const SPRITE = size.sprite.sm;
const OVERLAP = 0.5;

function Side({ archetype, player, align, spriteSize }: { archetype: string | null | undefined; player: string; align: 'left' | 'right'; spriteSize: number }) {
  const sprites = <DeckSprites archetype={archetype} size={spriteSize} overlap={OVERLAP} />;
  return (
    <View style={styles.side}>
      {align === 'left' ? sprites : null}
      <View style={styles.names}>
        {/* The player's name beside their deck's sprite (the sprite already says which deck). */}
        <Text variant="footnote" weight="semibold" align={align} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {player}
        </Text>
      </View>
      {align === 'right' ? sprites : null}
    </View>
  );
}

/**
 * The matchup row: your deck's sprites and your name on the left, the opponent's on the right, your
 * result between them. Fixed height so it fits the bar; long names truncate.
 */
export function MatchupBar({ log, myDeck, oppDeck, width, spriteSize = SPRITE }: { log: BattleLog; myDeck: string | null; oppDeck: string | null; width?: number; spriteSize?: number }) {
  const [me, opp] = log.players;
  return (
    <View style={[styles.row, { height: spriteSize }, width ? { width } : null]} accessible accessibilityLabel={t('mobile.logs.a11y', '{mine} versus {theirs}, {result}', { mine: archetypeLabel(myDeck ?? me.deck), theirs: archetypeLabel(oppDeck ?? opp.deck), result: resultWord(me.result) })}>
      <Side archetype={myDeck ?? me.deck} player={me.name} align="left" spriteSize={spriteSize} />
      <ResultBadge result={me.result} size="sm" />
      <Side archetype={oppDeck ?? opp.deck} player={opp.name} align="right" spriteSize={spriteSize} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  side: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  names: { flex: 1, minWidth: 0 },
});
