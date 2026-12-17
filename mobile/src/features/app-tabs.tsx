import { NativeTabs } from 'expo-router/native-tabs';

import { bottomSurfaceSupported, TransportHostContext } from '@/features/replay/replay-transport';
import { useTheme } from '@/ui';
import { t } from '@/i18n';

/** iOS/Android: system tab bar (Liquid Glass on iOS 26, Material 3 on Android). */
export default function AppTabs() {
  const { colors } = useTheme();
  return (
    <TransportHostContext.Provider value={bottomSurfaceSupported}>
      <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">
        <NativeTabs.Trigger name="(logs)">
          <NativeTabs.Trigger.Label>{t('breadcrumbs.logs', 'Logs')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{
              default: 'list.bullet.rectangle',
              selected: 'list.bullet.rectangle.fill',
            }}
            md="receipt_long"
          />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="tournaments">
          <NativeTabs.Trigger.Label>{t('sidebar.tournaments', 'Tournaments')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'trophy', selected: 'trophy.fill' }} md="emoji_events" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="stats">
          <NativeTabs.Trigger.Label>{t('sidebar.tcg.stats', 'Stats')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Label>{t('mobile.tabs.profile', 'Profile')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{
              default: 'person.crop.circle',
              selected: 'person.crop.circle.fill',
            }}
            md="account_circle"
          />
        </NativeTabs.Trigger>
      </NativeTabs>
    </TransportHostContext.Provider>
  );
}
