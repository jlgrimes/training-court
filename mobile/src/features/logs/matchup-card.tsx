import type { BattleLog } from '@training-court/core';
import { StyleSheet, View } from 'react-native';

import { archetypeLabel, Card, DeckSprites, ResultBadge, space, Text, useTheme } from '@/ui';

function PrizeDots({ taken }: { taken: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.prizes} accessibilityLabel={`${taken} of 6 prizes taken`}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={[styles.prize, { backgroundColor: i < taken ? colors.prize : colors.surfaceMuted }]} />
      ))}
    </View>
  );
}

function Side({ label, name, archetype, result, taken }: { label: string; name: string; archetype: string | null | undefined; result: string; taken: number }) {
  return (
    <View style={styles.side}>
      <Text variant="overline" tone="secondary">
        {label}
      </Text>
      <DeckSprites archetype={archetype} size={64} />
      <Text variant="headline" style={styles.center} numberOfLines={2}>
        {archetypeLabel(archetype)}
      </Text>
      <Text variant="footnote" tone="secondary" numberOfLines={1}>
        {name}
      </Text>
      <ResultBadge result={result} size="lg" />
      <PrizeDots taken={taken} />
    </View>
  );
}

/** Scoreboard: you on the left, opponent on the right (design from the SwiftUI prototype in PR #88). */
export function MatchupCard({ log, myDeck, oppDeck }: { log: BattleLog; myDeck: string | null; oppDeck: string | null }) {
  const [me, opp] = log.players;
  const last = log.sections[log.sections.length - 1]?.prizesAfterTurn ?? {};
  const taken = (name: string) => Math.max(0, 6 - (last[name] ?? 6));
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Side label="You" name={me.name} archetype={myDeck ?? me.deck} result={me.result} taken={taken(me.name)} />
        <Text variant="title2" tone="tertiary" rounded weight="900" style={styles.vs}>
          vs
        </Text>
        <Side label="Opponent" name={opp.name} archetype={oppDeck ?? opp.deck} result={opp.result} taken={taken(opp.name)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: space.xl },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  side: { flex: 1, alignItems: 'center', gap: space.sm },
  vs: { marginTop: 46 },
  center: { textAlign: 'center' },
  prizes: { flexDirection: 'row', gap: 4 },
  prize: { width: 9, height: 12, borderRadius: 2.5 },
});
