import { Button, Host, Label, Menu, RNHostView } from '@expo/ui/swift-ui';
import { accessibilityLabel, frame } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import { Icon, size, useTheme } from '@/ui';
import { t } from '@/i18n';

import type { MoreMenuAction } from './more-menu-button';
import { moreStyle } from './more-menu-button';

/**
 * Three-dot button that opens the system SwiftUI Menu: it morphs into the glass list anchored to the button.
 * Icons are the website's Lucide set (the same PNGs the Android and web menus use), hosted as React Native
 * views inside SwiftUI.
 */
export function MoreMenuButton({ actions }: { id: string; actions: MoreMenuAction[] }) {
  const { colors } = useTheme();
  const s = size.control.sm;
  return (
    <View style={[moreStyle, { backgroundColor: colors.surfaceMuted }]}>
      <Host style={{ width: s, height: s }}>
        <Menu
          label={
            <RNHostView matchContents>
              <Icon name="ellipsis" size={size.icon.sm} color={colors.accent} />
            </RNHostView>
          }
          modifiers={[frame({ width: s, height: s }), accessibilityLabel(t('mobile.logs.more', 'More options'))]}>
          {actions.map((a) => (
            <Button key={a.label} onPress={a.onPress}>
              <Label
                title={a.label}
                icon={
                  <RNHostView matchContents>
                    <Icon name={a.icon} size={size.icon.md} color={colors.text} />
                  </RNHostView>
                }
              />
            </Button>
          ))}
        </Menu>
      </Host>
    </View>
  );
}
