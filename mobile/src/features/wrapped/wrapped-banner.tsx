import { isWrappedDay } from '@training-court/core';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { DeckSprites, haptics, Icon, opacity, radius, size, space } from '@/ui';

import { BANDS, T } from './wrapped-parts';

/** The year being wrapped: December shows the year that's ending, January the one that just did. */
export function wrappedYear(now = new Date()): number | null {
  if (now.getMonth() === 11) return now.getFullYear();
  if (now.getMonth() === 0) return now.getFullYear() - 1;
  return null;
}

/** Whether to offer Wrapped to a player who played on these days (YYYY-MM-DD): only in season, and only with something in it. */
export function hasWrapped(days: string[]) {
  const year = wrappedYear();
  return !!year && days.some((d) => isWrappedDay(d, year));
}

/** Opens TC Wrapped from the top of a list, in December and January (see hasWrapped). */
export function WrappedBanner({ deck }: { deck: string | null }) {
  const year = wrappedYear();
  if (!year) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptics.tap();
        router.push('/wrapped');
      }}
      style={({ pressed }) => [styles.banner, { opacity: pressed ? opacity.pressed : 1 }]}>
      <DeckSprites archetype={deck?.split(',')[0] ?? null} size={size.sprite.md} />
      <View style={styles.text}>
        <T as="strong" color={BANDS.indigo.text}>{t('mobile.wrapped.title', 'Your {year} Wrapped', { year })}</T>
        <T as="small" fit color={BANDS.indigo.soft}>
          {t('mobile.wrapped.bannerBody', 'Your decks, records and best finishes')}
        </T>
      </View>
      <Icon name="chevron-right" size={size.icon.sm} color={BANDS.indigo.soft} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingRight: space.lg, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: BANDS.indigo.fill },
  // Grows from nothing: inside the iOS list header, flex: 1 lets long translations push the arrow out.
  text: { width: 0, flexGrow: 1, gap: space.xxs },
});
