import { Pressable } from 'react-native';

import { haptics, Icon, hitSlop, opacity, size, useTheme } from '@/ui';

import { t } from '@/i18n';

import { showLogMenu } from './log-detail';

export type MoreMenuAction = { label: string; sf: 'pencil' | 'note.text'; onPress: () => void };

/** Three-dot button for a log's more menu (Edit decks, Notes); the simple dialog on Android and web. */
export function MoreMenuButton({ id }: { id: string; actions: MoreMenuAction[] }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('mobile.logs.more', 'More options')}
      hitSlop={hitSlop.sm}
      onPress={() => {
        haptics.tap();
        showLogMenu(id);
      }}
      style={({ pressed }) => [moreStyle, { backgroundColor: colors.surfaceMuted, opacity: pressed ? opacity.pressed : 1 }]}>
      <Icon sf="ellipsis" md="more_horiz" size={size.icon.sm} color={colors.accent} />
    </Pressable>
  );
}

export const moreStyle = { width: size.control.sm, height: size.control.sm, borderRadius: size.control.sm / 2, alignItems: 'center', justifyContent: 'center' } as const;
