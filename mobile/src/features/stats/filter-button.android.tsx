import { DropdownMenu, DropdownMenuItem, HorizontalDivider, Host, RNHostView, Text as ComposeText } from '@expo/ui/jetpack-compose';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { haptics, hitSlop, opacity, radius, size, space, useTheme } from '@/ui';

import type { FilterChoice } from './stats-view';

/** Android: filter button in the Stats app bar. Opens the platform menu, like the three-dot MoreMenuButton. */
export function StatsFilterButton({ sections, active }: { sections: FilterChoice[][]; active: boolean }) {
  const { colors, dark } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Host matchContents colorScheme={dark ? 'dark' : 'light'}>
      <DropdownMenu expanded={open} onDismissRequest={() => setOpen(false)} color={colors.surface}>
        <DropdownMenu.Trigger>
          <RNHostView matchContents>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('mobile.stats.filter', 'Filter')}
              hitSlop={hitSlop.md}
              onPress={() => {
                haptics.tap();
                setOpen(true);
              }}
              style={({ pressed }) => [styles.button, { opacity: pressed ? opacity.muted : 1, backgroundColor: active ? colors.accentSoft : 'transparent' }]}>
              {/* Not in the icon font: three lines, each shorter than the last. */}
              {[18, 12, 6].map((width) => (
                <View key={width} style={[styles.line, { width, backgroundColor: colors.accent }]} />
              ))}
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {sections.map((choices, i) => (
            <Fragment key={i}>
              {i ? <HorizontalDivider /> : null}
              {choices.map((c) => (
                <DropdownMenuItem
                  key={c.label}
                  elementColors={{ textColor: c.selected ? colors.accent : colors.text }}
                  onClick={() => {
                    setOpen(false);
                    c.onPress();
                  }}>
                  <DropdownMenuItem.Text>
                    <ComposeText>{c.selected ? c.label + '  ✓' : c.label}</ComposeText>
                  </DropdownMenuItem.Text>
                </DropdownMenuItem>
              ))}
            </Fragment>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}

const styles = StyleSheet.create({
  button: { width: size.control.sm + space.xs * 2, height: size.control.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  line: { height: 2, borderRadius: 1 },
});
