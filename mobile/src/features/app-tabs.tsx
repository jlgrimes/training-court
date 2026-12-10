import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/ui';
import { t } from '@/i18n';

/** iOS/Android: system tab bar (Liquid Glass on iOS 26, Material 3 on Android). */
export default function AppTabs() {
  const { colors } = useTheme();
  return (
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="(logs)">
        <NativeTabs.Trigger.Label>{t('breadcrumbs.logs', 'Logs')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }} md="receipt_long" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tournaments">
        <NativeTabs.Trigger.Label>{t('sidebar.tournaments', 'Tournaments')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'trophy', selected: 'trophy.fill' }} md="emoji_events" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="pocket">
        <NativeTabs.Trigger.Label>{t('breadcrumbs.pocket', 'Pocket')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'iphone.gen3', selected: 'iphone.gen3' }} md="smartphone" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
