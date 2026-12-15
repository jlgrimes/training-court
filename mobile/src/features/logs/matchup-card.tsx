import type { BattleLog } from '@training-court/core';
import { StyleSheet, View } from 'react-native';

import { archetypeNames, Card, DeckSprites, ResultBadge, size, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

function PrizeDots({ taken }: { taken: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.prizes} accessibilityLabel={t('mobile.logs.prizesTaken', '{n} of 6 prizes taken', { n: taken })}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={[styles.prize, { backgroundColor: i < taken ? colors.prize : colors.surfaceMuted }]} />
      ))}
    </View>
  );
}

/** Deck name with each Pokémon on its own line, so narrow columns never break a name mid-word. */
export function DeckName({ archetype, align = 'center' }: { archetype: string | null | undefined; align?: 'left' | 'center' }) {
  const names = archetypeNames(archetype);
  return (
    <View style={{ alignItems: align === 'center' ? 'center' : 'flex-start', alignSelf: 'stretch' }}>
      {(names.length ? names : [t('mobile.deck.unknown', 'Unknown deck')]).slice(0, 2).map((n) => (
        <Text key={n} variant="headline" align={align} numberOfLines={1}>
          {n}
        </Text>
      ))}
    </View>
  );
}

function Side({ label, name, archetype, result, taken }: { label: string; name: string; archetype: string | null | undefined; result: string; taken: number }) {
  return (
    <View style={styles.side}>
      <Text variant="overline" tone="secondary" numberOfLines={1}>
        {label}
      </Text>
      <DeckSprites archetype={archetype} size={size.sprite.lg} />
      <DeckName archetype={archetype} />
      <Text variant="footnote" tone="secondary" numberOfLines={1}>
        {name}
      </Text>
      <ResultBadge result={result} size="lg" />
      <PrizeDots taken={taken} />
    </View>
  );
}

/** Scoreboard: you on the left, opponent on the right. */
export function MatchupCard({ log, myDeck, oppDeck }: { log: BattleLog; myDeck: string | null; oppDeck: string | null }) {
  const [me, opp] = log.players;
  const last = log.sections[log.sections.length - 1]?.prizesAfterTurn ?? {};
  const taken = (name: string) => Math.max(0, 6 - (last[name] ?? 6));
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Side label={t('mobile.common.you', 'You')} name={me.name} archetype={myDeck ?? me.deck} result={me.result} taken={taken(me.name)} />
        <View style={styles.vs}>
          <Text variant="footnote" tone="tertiary" weight="black">
            {t('mobile.logs.vsCaps', 'VS')}
          </Text>
        </View>
        <Side label={t('common.opponent', 'Opponent')} name={opp.name} archetype={oppDeck ?? opp.deck} result={opp.result} taken={taken(opp.name)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: space.xl },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  side: { flex: 1, alignItems: 'center', gap: space.sm },
  // Centers "VS" on the sprite row: overline line + gap + half the sprite box.
  vs: { height: size.sprite.lg, justifyContent: 'center', marginTop: space.lg + space.sm },
  prizes: { flexDirection: 'row', gap: space.xs },
  prize: { width: size.prizeDot.width, height: size.prizeDot.height, borderRadius: size.prizeDot.radius },
});
