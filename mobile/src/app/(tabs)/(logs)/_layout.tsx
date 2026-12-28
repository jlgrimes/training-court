import { router, Stack } from 'expo-router';
import { Platform, View } from 'react-native';

import { HeaderButton } from '@/features/header-button';
import { openLogDecks, openLogNotes } from '@/features/logs/log-detail';
import { MoreMenuButton } from '@/features/logs/more-menu-button';
import { importRequests } from '@/features/logs/import-events';
import { detailScreenOptions, symbol, tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';
import { t } from '@/i18n';

// Every header option is static or comes from route params, so the native header is complete
// before the screen's first frame (nothing is set from an effect after data loads).
export default function LogsLayout() {
  const { colors } = useTheme();
  const reviewLabel = t('battleLogs.input.reviewTitle', 'Review battle log');
  const review = () => router.push('/import-log');
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('sidebar.tcg.battleLogs', 'Battle Logs'), ...(Platform.OS === 'ios'
                ? {
                    // iOS: the same native bar button as the three-dot more menu on the detail screen (same glass background, size and position), with a plus.
                    unstable_headerRightItems: () => [
                      {
                        type: 'button' as const,
                        label: reviewLabel,
                        accessibilityLabel: reviewLabel,
                        icon: symbol('square.and.pencil'),
                        tintColor: colors.accent,
                        onPress: review,
                      },
                      {
                        type: 'button' as const,
                        label: t('mobile.logs.import', 'Import battle log'),
                        icon: symbol('plus'),
                        accessibilityLabel: t('mobile.logs.import', 'Import battle log'),
                        tintColor: colors.accent,
                        onPress: importRequests.emit,
                      },
                    ],
                  }
                : { headerRight: () => (
                    <View style={{ flexDirection: 'row' }}>
                      <HeaderButton name="square-pen" label={reviewLabel} onPress={review} />
                      <HeaderButton name="plus" label={t('mobile.logs.import', 'Import battle log')} onPress={importRequests.emit} />
                    </View>
                  ) }),
            }} />
      {/* Same native bar as the tournament detail (system back button, which morphs from the list on push, and the actions on the right: the more menu, Edit decks / Notes). Untitled on iOS: the matchup is the first row of the page, not a navigation title view (a custom title view zoomed and re-centered after the push on iOS 26). The back button is the system one, as on tournaments. */}
      <Stack.Screen
        name="logs/[id]"
        options={({ route }) => {
          const p = (route.params ?? {}) as { id?: string };
          return {
            ...detailScreenOptions(t('sidebar.tcg.battleLogs', 'Battle Logs')),
            // iOS: the system UIMenu anchored to the three-dot bar button (it morphs into the glass list). Android: the Material dropdown menu anchored to the overflow button.
            ...(Platform.OS === 'ios'
              ? {
                  unstable_headerRightItems: () => [
                    {
                      type: 'menu' as const,
                      label: t('mobile.logs.more', 'More options'),
                      icon: symbol('ellipsis'),
                      accessibilityLabel: t('mobile.logs.more', 'More options'),
                      tintColor: colors.accent,
                      menu: {
                        items: [
                          { type: 'action' as const, label: t('mobile.logs.editDecks', 'Edit decks'), icon: symbol('pencil'), onPress: () => openLogDecks(p.id ?? '') },
                          { type: 'action' as const, label: t('battleLogs.notes.title', 'Notes'), icon: symbol('note.text'), onPress: () => openLogNotes(p.id ?? '') },
                        ],
                      },
                    },
                  ],
                }
              : {
                  headerRight: () => (
                    <MoreMenuButton
                      id={p.id ?? ''}
                      actions={[
                        { label: t('mobile.logs.editDecks', 'Edit decks'), icon: 'pencil', onPress: () => openLogDecks(p.id ?? '') },
                        { label: t('battleLogs.notes.title', 'Notes'), icon: 'notepad-text', onPress: () => openLogNotes(p.id ?? '') },
                      ]}
                    />
                  ),
                }),
          };
        }}
      />
    </Stack>
  );
}
