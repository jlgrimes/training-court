import { DropdownMenu, DropdownMenuItem, Host, RNHostView, Text as ComposeText } from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { haptics, hitSlop, Icon, opacity, size, space, useTheme } from '@/ui';
import { t } from '@/i18n';

import type { MoreMenuAction } from './more-menu-button';

/**
 * Android: the three-dot overflow button opens the platform menu (Material 3 DropdownMenu anchored to
 * the button), the counterpart of the iOS system menu. Used in the top app bar of the battle log and the tournament.
 */
export function MoreMenuButton({ actions }: { id: string; actions: MoreMenuAction[] }) {
  const { colors, dark } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Host matchContents colorScheme={dark ? 'dark' : 'light'}>
      <DropdownMenu expanded={open} onDismissRequest={() => setOpen(false)} color={colors.surface}>
        <DropdownMenu.Trigger>
          <RNHostView matchContents>
            <Pressable
              testID="more-menu-button"
              accessibilityRole="button"
              accessibilityLabel={t('mobile.logs.more', 'More options')}
              hitSlop={hitSlop.md}
              onPress={() => {
                haptics.tap();
                setOpen(true);
              }}
              style={({ pressed }) => ({ opacity: pressed ? opacity.muted : 1, paddingHorizontal: space.xs, width: size.control.sm + space.xs * 2, height: size.control.sm, alignItems: 'center', justifyContent: 'center' })}>
              <Icon sf="ellipsis" md="more_vert" size={size.icon.md} color={colors.accent} />
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {actions.map((a) => (
            <DropdownMenuItem
              key={a.label}
              elementColors={{ textColor: colors.text }}
              onClick={() => {
                setOpen(false);
                a.onPress();
              }}>
              <DropdownMenuItem.Text>
                <ComposeText>{a.label}</ComposeText>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
