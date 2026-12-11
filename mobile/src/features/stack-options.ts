import { Platform } from 'react-native';

import { fonts, type Palette } from '@/ui';

/** Shared header style for every tab's stack: large titles under a translucent/glass bar on iOS. */
export const tabStackOptions = (colors: Palette) =>
  ({
    headerLargeTitleEnabled: Platform.OS === 'ios',
    headerTransparent: Platform.OS === 'ios',
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerTintColor: colors.accent,
    headerTitleStyle: { color: colors.text, fontFamily: fonts.semibold },
    headerLargeTitleStyle: { color: colors.text, fontFamily: fonts.bold },
    headerStyle: Platform.OS === 'ios' ? undefined : { backgroundColor: colors.background },
    contentStyle: { backgroundColor: colors.background },
  }) as const;
