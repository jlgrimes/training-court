import { router, Stack } from 'expo-router';
import { Platform, View } from 'react-native';

import { HeaderButton } from '@/features/header-button';
import { detailScreenOptions, symbol, tabStackOptions } from '@/features/stack-options';
import { MoreMenuButton } from '@/features/logs/more-menu-button';
import { useTheme } from '@/ui';
import { requestTournamentShare } from '@/features/tournaments/share-tournament';
import { t } from '@/i18n';

const newTournament = () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg' } });

// Static / route-param header options only: the header is complete on the first frame.
export default function TournamentsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('tournaments.header', 'Tournaments'), ...(Platform.OS === 'ios'
                ? {
                    // iOS: the same native bar button as the three-dot more menu on the detail screen (same glass background, size and position), with a plus.
                    unstable_headerRightItems: () => [
                      {
                        type: 'button' as const,
                        label: t('tournaments.newTournament', 'New Tournament'),
                        icon: symbol('plus'),
                        accessibilityLabel: t('tournaments.newTournament', 'New Tournament'),
                        tintColor: colors.accent,
                        onPress: newTournament,
                      },
                    ],
                  }
                : { headerRight: () => <HeaderButton name="plus" label={t('tournaments.newTournament', 'New Tournament')} onPress={newTournament} /> }),
            }} />
      <Stack.Screen
        name="[id]"
        options={({ route }) => {
          const p = (route.params ?? {}) as { id?: string; title?: string };
          return {
            ...detailScreenOptions(t('mobile.tournaments.tournament', 'Tournament')),
            ...(Platform.OS === 'ios' ? { title: p.title ?? '' } : null),
            // Same three-dot more menu as the battle log: Edit tournament, Notes (notes open in the notes sheet).
            // iOS: the system UIMenu anchored to the three-dot bar button (it morphs into the glass list). Android: the Material dropdown menu anchored to the overflow button.
            ...(Platform.OS === 'ios'
              ? {
                  unstable_headerRightItems: () => [
                    {
                      type: 'button' as const,
                      label: t('mobile.tournaments.screenshot', 'Tournament screenshot'),
                      accessibilityLabel: t('mobile.tournaments.screenshot', 'Tournament screenshot'),
                      icon: symbol('camera.viewfinder'),
                      tintColor: colors.accent,
                      onPress: () => requestTournamentShare(p.id ?? ''),
                    },
                    {
                      type: 'menu' as const,
                      label: t('mobile.logs.more', 'More options'),
                      icon: symbol('ellipsis'),
                      accessibilityLabel: t('mobile.logs.more', 'More options'),
                      tintColor: colors.accent,
                      menu: {
                        items: [
                          { type: 'action' as const, label: t('mobile.tournaments.edit', 'Edit tournament'), icon: symbol('pencil'), onPress: () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg', id: p.id ?? '' } }) },
                          { type: 'action' as const, label: t('battleLogs.notes.title', 'Notes'), icon: symbol('note.text'), onPress: () => router.push({ pathname: '/notes-edit', params: { kind: 'tournament', id: p.id ?? '' } }) },
                        ],
                      },
                    },
                  ],
                }
              : {
                  headerRight: () => (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <HeaderButton name="maximize-2" label={t('mobile.tournaments.screenshot', 'Tournament screenshot')} onPress={() => requestTournamentShare(p.id ?? '')} />
                    <MoreMenuButton
                      id={p.id ?? ''}
                      actions={[
                        { label: t('mobile.tournaments.edit', 'Edit tournament'), icon: 'pencil', onPress: () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg', id: p.id ?? '' } }) },
                        { label: t('battleLogs.notes.title', 'Notes'), icon: 'notepad-text', onPress: () => router.push({ pathname: '/notes-edit', params: { kind: 'tournament', id: p.id ?? '' } }) },
                      ]}
                    />
                    </View>
                  ),
                }),
          };
        }}
      />
    </Stack>
  );
}
