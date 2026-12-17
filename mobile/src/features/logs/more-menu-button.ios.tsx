import { Button, Host, Image, Menu } from '@expo/ui/swift-ui';
import { accessibilityLabel, frame } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import { size, useTheme } from '@/ui';
import { t } from '@/i18n';

import type { MoreMenuAction } from './more-menu-button';
import { moreStyle } from './more-menu-button';

/** Three-dot button that opens the system SwiftUI Menu: it morphs into the glass list anchored to the button. */
export function MoreMenuButton({ actions }: { id: string; actions: MoreMenuAction[] }) {
  const { colors } = useTheme();
  const s = size.control.sm;
  return (
    <View style={[moreStyle, { backgroundColor: colors.surfaceMuted }]}>
      <Host style={{ width: s, height: s }}>
        <Menu
          label={<Image systemName="ellipsis" color={colors.accent} size={size.icon.sm} />}
          modifiers={[frame({ width: s, height: s }), accessibilityLabel(t('mobile.logs.more', 'More options'))]}>
          {actions.map((a) => (
            <Button key={a.label} label={a.label} systemImage={a.sf} onPress={a.onPress} />
          ))}
        </Menu>
      </Host>
    </View>
  );
}
