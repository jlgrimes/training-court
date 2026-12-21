import { Platform } from 'react-native';

import { fonts, hairline, typeScale, type Palette } from '@/ui';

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
    contentStyle: {
      backgroundColor: colors.background,
      // The native Android bar has no border prop; draw the divider just above it.
      ...(Platform.OS === 'android' ? { borderBottomColor: colors.divider, borderBottomWidth: hairline } : null),
    },
  }) as const;

/** Keep Android detail titles on the same flat surface as the tabs. iOS keeps untitled glass. */
export const detailScreenOptions = (title: string) =>
  ({
    title: Platform.OS === 'android' ? title : '',
    headerLargeTitleEnabled: false,
  }) as const;
/**
 * Icon for an iOS header button or its menu items. Always a system symbol: react-native-screens loads image
 * icons asynchronously after an over-the-air update, so buttons flash their text label and menu items stay blank.
 */
export const symbol = <N extends string>(name: N) => ({ type: 'sfSymbol' as const, name });
