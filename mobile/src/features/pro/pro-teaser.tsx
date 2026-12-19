import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { Card, haptics, hairline, Icon, opacity, radius, size, space, Text, useTheme } from '@/ui';

import { proIdeas, useProWaitlist } from './pro-ideas';

// Once per app launch, so the denominator is "players who saw the card", not scroll or re-render counts.
let viewedThisLaunch = false;

/** Tests only. */
export const resetProTeaserForTests = () => {
  viewedThisLaunch = false;
};

/** Stats tab card: three Pro ideas marked "Coming soon". Opening one shows the details and an early-access button. */
export function ProTeaser() {
  const { colors } = useTheme();
  const { userId, isDemo } = useAuth();
  const { joined } = useProWaitlist();
  useEffect(() => {
    if (isDemo || !userId || viewedThisLaunch) return;
    viewedThisLaunch = true;
    track(['live', userId], 'pro_teaser_viewed');
  }, [isDemo, userId]);
  // Demo data powers the store screenshots; keep unreleased ideas out of them (dev builds still show it for QA).
  if (isDemo && !__DEV__) return null;
  const ideas = proIdeas();
  return (
    <Card padded={false} testID="pro-teaser">
      <View style={styles.header}>
        <Icon name="sparkles" size={size.icon.sm} color={colors.accent} />
        <Text variant="overline" tone="accent" style={styles.flex}>
          {t('mobile.pro.name', 'Training Court Pro')}
        </Text>
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Text variant="caption" weight="semibold" tone="accent">
            {t('mobile.pro.comingSoon', 'Coming soon')}
          </Text>
        </View>
      </View>
      <Text variant="footnote" tone="secondary" style={styles.intro}>
        {t('mobile.pro.intro', 'Ideas we are working on. Everything you use today stays free.')}
      </Text>
      {ideas.map((idea) => {
        const on = joined.includes(idea.feature);
        return (
          <Pressable
            key={idea.feature}
            testID={'pro-idea-' + idea.feature}
            accessibilityRole="button"
            accessibilityLabel={idea.title + ', ' + idea.summary + (on ? ', ' + t('mobile.pro.onList', "You're on the list") : '')}
            onPress={() => {
              haptics.tap();
              router.push({ pathname: '/pro-preview', params: { feature: idea.feature } });
            }}
            style={({ pressed }) => [styles.row, { borderTopColor: colors.border, opacity: pressed ? opacity.pressed : 1 }]}>
            <View style={[styles.iconWell, { backgroundColor: colors.accentSoft }]}>
              <Icon name={idea.icon} size={size.icon.md} color={colors.accent} />
            </View>
            <View style={styles.flex}>
              <Text variant="headline" numberOfLines={1}>
                {idea.title}
              </Text>
              <Text variant="footnote" tone="secondary">
                {idea.summary}
              </Text>
            </View>
            <Icon name={on ? 'circle-check-big' : 'chevron-right'} size={size.icon.sm} color={on ? colors.accent : colors.textTertiary} />
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.lg, paddingTop: space.md },
  badge: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: space.xxs },
  intro: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, borderTopWidth: hairline },
  iconWell: { width: size.control.sm, height: size.control.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: space.xxs },
});
