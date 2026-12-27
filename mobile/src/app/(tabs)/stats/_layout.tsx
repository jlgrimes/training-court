import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { useMatchups } from '@/data/queries';
import { detailScreenOptions, symbol, tabStackOptions } from '@/features/stack-options';
import { StatsFilterButton } from '@/features/stats/filter-button';
import { filterLabel, filterMenu, statsDeckLabel, useStatsFilter } from '@/features/stats/stats-view';
import { t } from '@/i18n';
import { useTheme } from '@/ui';

// The filter button is there from the first frame; only its menu's formats wait for data.
export default function StatsLayout() {
  const { colors } = useTheme();
  const f = useStatsFilter();
  const sections = filterMenu(useMatchups().data ?? [], f);
  const active = filterLabel(f) !== '';
  const label = t('mobile.stats.filter', 'Filter');
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen
        name="index"
        options={{
          title: t('sidebar.tcg.stats', 'Stats'),
          ...(Platform.OS === 'ios'
            ? {
                unstable_headerRightItems: () => [
                  {
                    type: 'menu' as const,
                    label,
                    icon: symbol(active ? 'line.3.horizontal.decrease.circle.fill' : 'line.3.horizontal.decrease'),
                    accessibilityLabel: label,
                    tintColor: colors.accent,
                    menu: {
                      // One pick per section, two sections: iOS's single selection would allow one checkmark in the whole menu.
                      multiselectable: true,
                      items: sections.map((choices) => ({
                        type: 'submenu' as const,
                        label: '',
                        inline: true,
                        multiselectable: true,
                        items: choices.map((c) => ({ type: 'action' as const, label: c.label, state: c.selected ? ('on' as const) : ('off' as const), onPress: c.onPress })),
                      })),
                    },
                  },
                ],
              }
            : { headerRight: () => <StatsFilterButton sections={sections} active={active} /> }),
        }}
      />
      <Stack.Screen
        name="[deck]"
        options={({ route }) => ({
          ...detailScreenOptions(statsDeckLabel((route.params as { deck?: string } | undefined)?.deck)),
        })}
      />
    </Stack>
  );
}
