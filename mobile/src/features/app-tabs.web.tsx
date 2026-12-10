import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface, space, Text, useTheme } from '@/ui';
import { t } from '@/i18n';

/** Web/desktop: floating glass nav bar instead of a phone tab bar. */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <NavBar>
          <TabTrigger name="(logs)" href="/" asChild>
            <NavButton>{t('breadcrumbs.logs', 'Logs')}</NavButton>
          </TabTrigger>
          <TabTrigger name="tournaments" href="/tournaments" asChild>
            <NavButton>{t('sidebar.tournaments', 'Tournaments')}</NavButton>
          </TabTrigger>
          <TabTrigger name="pocket" href="/pocket" asChild>
            <NavButton>{t('breadcrumbs.pocket', 'Pocket')}</NavButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <NavButton>Profile</NavButton>
          </TabTrigger>
        </NavBar>
      </TabList>
    </Tabs>
  );
}

function NavBar({ children, ...rest }: { children?: React.ReactNode }) {
  return (
    <View {...rest} style={styles.wrap}>
      <GlassSurface style={styles.bar}>
        <Text variant="headline" weight="800" style={styles.brand}>
          Training Court
        </Text>
        {children}
      </GlassSurface>
    </View>
  );
}

type NavButtonProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'>;

function NavButton({ children, isFocused, ...props }: NavButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable {...props} style={[styles.button, isFocused && { backgroundColor: colors.accentSoft }]}>
      <Text variant="subhead" weight="600" tone={isFocused ? 'accent' : 'secondary'}>
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', bottom: space.lg, width: '100%', alignItems: 'center', paddingHorizontal: space.lg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.xs, borderRadius: 999, maxWidth: 760, width: '100%' },
  brand: { marginHorizontal: space.md, marginRight: 'auto' },
  button: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 999 },
});
