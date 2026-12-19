import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { bottomSurfaceSupported, TransportHostContext } from '@/features/replay/replay-transport';
import { fonts, iconSource, size, typeScale, useTheme } from '@/ui';
import { t } from '@/i18n';

/**
 * iOS/Android: system tab bar (Liquid Glass on iOS 26, Material 3 on Android). Icons are the website's
 * Lucide set, the same outline image on both platforms and in both the default and selected state
 * (selection only changes the tint), rendered at size.icon.tab. Labels are Geist at the caption size on both
 * platforms instead of each system font (SF on iOS, Roboto on Android).
 */
const TAB_ICON = size.icon.tab;
const TAB_LABEL = { fontFamily: fonts.medium, fontSize: typeScale.caption.fontSize };

export default function AppTabs() {
  const { colors } = useTheme();
  // Leave the system glass appearance on iOS; Android otherwise uses wallpaper-derived colors.
  const appearance = Platform.OS === 'android'
    ? {
        backgroundColor: colors.background,
        disableIndicator: true,
        rippleColor: colors.pressOverlay,
        iconColor: { default: colors.textSecondary, selected: colors.accent },
        labelStyle: {
          default: { ...TAB_LABEL, color: colors.textSecondary },
          selected: { ...TAB_LABEL, color: colors.accent },
        },
      }
    : { labelStyle: TAB_LABEL };
  return (
    <TransportHostContext.Provider value={bottomSurfaceSupported}>
      <NativeTabs
        tintColor={colors.accent}
        {...appearance}
        labelVisibilityMode="labeled"
        minimizeBehavior="onScrollDown">
        <NativeTabs.Trigger name="(logs)">
          <NativeTabs.Trigger.Label>{t('breadcrumbs.logs', 'Logs')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={iconSource('scroll-text', TAB_ICON)} renderingMode="template" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="tournaments">
          <NativeTabs.Trigger.Label>{t('sidebar.tournaments', 'Tournaments')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={iconSource('trophy', TAB_ICON)} renderingMode="template" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="stats">
          <NativeTabs.Trigger.Label>{t('sidebar.tcg.stats', 'Stats')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={iconSource('chart-bar-decreasing', TAB_ICON)} renderingMode="template" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Label>{t('mobile.tabs.profile', 'Profile')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={iconSource('circle-user-round', TAB_ICON)} renderingMode="template" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </TransportHostContext.Provider>
  );
}
