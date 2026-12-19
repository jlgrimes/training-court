import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-provider';
import { isProFeature, proIdeas, useProWaitlist } from '@/features/pro/pro-ideas';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { Button, haptics, Icon, radius, size, space, Text, useTheme } from '@/ui';

/** One "coming soon" Pro idea: what it would do, and a button to ask for early access. Nothing is sold here. */
export default function ProPreviewScreen() {
  const { colors } = useTheme();
  const { feature } = useLocalSearchParams<{ feature: string }>();
  const { userId, isDemo } = useAuth();
  const { joined, join } = useProWaitlist();
  const idea = proIdeas().find((x) => x.feature === feature);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !idea || isDemo || !userId) return;
    opened.current = true;
    track(['live', userId], 'pro_feature_opened', { feature: idea.feature });
  }, [idea, isDemo, userId]);

  const close = () => router.back();
  if (!idea || !isProFeature(feature)) {
    return <Screen sheetHeader={<SheetHeader title={t('mobile.pro.name', 'Training Court Pro')} onCancel={close} cancelLabel={t('battleLogs.replay.close', 'Close')} />}>{null}</Screen>;
  }
  const on = joined.includes(idea.feature);
  return (
    <Screen
      contentStyle={styles.content}
      sheetHeader={<SheetHeader title={t('mobile.pro.name', 'Training Court Pro')} onCancel={close} cancelLabel={t('battleLogs.replay.close', 'Close')} />}>
      <View style={[styles.iconWell, { backgroundColor: colors.accentSoft }]}>
        <Icon name={idea.icon} size={size.icon.xl} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <Text variant="overline" tone="accent" align="center">
          {t('mobile.pro.comingSoon', 'Coming soon')}
        </Text>
        <Text variant="title2" align="center">
          {idea.title}
        </Text>
        <Text variant="body" tone="secondary" align="center">
          {idea.detail}
        </Text>
      </View>
      {on ? (
        <View style={styles.done} testID="pro-joined">
          <Icon name="circle-check-big" size={size.icon.lg} color={colors.accent} />
          <Text variant="headline" align="center">
            {t('mobile.pro.onList', "You're on the list")}
          </Text>
          <Text variant="footnote" tone="secondary" align="center">
            {t('mobile.pro.onListDetail', "You'll be among the first to try it when it's ready.")}
          </Text>
        </View>
      ) : (
        <Button
          testID="pro-join"
          title={t('mobile.pro.join', 'Get early access')}
          onPress={() => {
            haptics.success();
            join(idea.feature);
            if (!isDemo && userId) track(['live', userId], 'pro_waitlist_joined', { feature: idea.feature });
          }}
        />
      )}
      <Text variant="caption" tone="tertiary" align="center">
        {t('mobile.pro.stillFree', 'Everything you use in Training Court today stays free.')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg, alignItems: 'stretch', paddingTop: space.xl },
  iconWell: { alignSelf: 'center', width: size.avatar.lg, height: size.avatar.lg, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
  text: { gap: space.sm },
  done: { alignItems: 'center', gap: space.xs, paddingVertical: space.sm },
});
