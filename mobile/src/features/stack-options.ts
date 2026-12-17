import { Platform } from 'react-native';

import { fonts, typeScale, type Palette } from '@/ui';

/** Shared header style for every tab's stack: large titles under a translucent/glass bar on iOS. */
export const tabStackOptions = (colors: Palette) =>
  ({
    headerLargeTitleEnabled: Platform.OS === 'ios',
    headerTransparent: Platform.OS === 'ios',
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerTintColor: colors.accent,
    // Same size on both platforms (the system default is 17 pt on iOS, 20 sp on Android): the headline role.
    headerTitleStyle: { color: colors.text, fontFamily: fonts.semibold, fontSize: typeScale.headline.fontSize },
    headerLargeTitleStyle: { color: colors.text, fontFamily: fonts.bold },
    headerStyle: Platform.OS === 'ios' ? undefined : { backgroundColor: colors.background },
    contentStyle: { backgroundColor: colors.background },
  }) as const;

/**
 * Detail screens (log detail, tournament detail). On Android the bar shows a title and a bottom
 * shadow so the back arrow reads as a real header and scrolled content never looks like it runs
 * under a floating button. iOS keeps its untitled Liquid Glass bar.
 */
export const detailScreenOptions = (title: string) =>
  ({
    title: Platform.OS === 'android' ? title : '',
    headerLargeTitleEnabled: false,
    ...(Platform.OS === 'android' ? { headerShadowVisible: true } : null),
  }) as const;
