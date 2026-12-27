import type { BattleLogTurn } from '@training-court/core';
import { samePtcglUsername } from '@training-court/core';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, haptics, hitSlop, size, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

const PREVIEW = 3;

function TurnCard({ turn, index, me }: { turn: BattleLogTurn; index: number; me: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const mine = samePtcglUsername(turn.player, me);
  // The first line of a section repeats its title (e.g. "Setup"); show its sub-lines (coin flip) as actions instead.
  const actions = turn.actions.flatMap((a, i) =>
    i === 0 && a.title.trim() === turn.turnTitle.trim() ? a.details.map((d) => ({ title: d.trim(), details: [] as string[] })) : [a],
  );
  const shown = open ? actions : actions.slice(0, PREVIEW);
  const hidden = actions.length - shown.length;
  const prizes = Object.entries(turn.prizesAfterTurn);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.marker, { backgroundColor: !turn.player ? colors.tie : mine ? colors.accent : colors.textTertiary }]} />
        <View style={styles.flex}>
          <Text variant="headline" numberOfLines={1}>
            {index === 0 ? t('mobile.replay.setup', 'Setup') : turn.turnTitle}
          </Text>
          {prizes.length === 2 ? (
            <Text variant="footnote" tone="secondary">
              {t('mobile.logs.prizesLeft', 'Prizes left {list}', { list: prizes.map(([name, n]) => `${samePtcglUsername(name, me) ? t('mobile.common.you', 'You') : t('mobile.common.oppShort', 'Opp')} ${n}`).join(' · ') })}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.actions}>
        {shown.map((a, i) => (
          <View key={i} style={styles.action}>
            <Text variant="subhead">{a.title}</Text>
            {open
              ? a.details.map((d, j) => (
                  <Text key={j} variant="mono" tone="secondary">
                    {d.trim()}
                  </Text>
                ))
              : null}
          </View>
        ))}
      </View>
      {actions.length > PREVIEW || actions.some((a) => a.details.length) ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.tap();
            setOpen((v) => !v);
          }}
          hitSlop={hitSlop.sm}>
          <Text variant="subhead" tone="accent" weight="semibold">
            {open ? t('mobile.logs.showLess', 'Show less') : hidden > 0 ? t('mobile.logs.showAll', 'Show all {count} actions', { count: actions.length }) : t('mobile.logs.showDetails', 'Show details')}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

export function TurnTimeline({ turns, me }: { turns: BattleLogTurn[]; me: string }) {
  return (
    <View style={styles.list}>
      {turns.map((t, i) => (
        <TurnCard key={i} turn={t} index={i} me={me} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  card: { gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  marker: { width: size.timelineMarker, alignSelf: 'stretch', borderRadius: size.timelineMarker },
  flex: { flex: 1, gap: space.xxs },
  actions: { gap: space.sm },
  action: { gap: space.xxs },
});
