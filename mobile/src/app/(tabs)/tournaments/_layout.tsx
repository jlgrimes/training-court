import { router, Stack } from 'expo-router';

import { HeaderButton } from '@/features/header-button';
import { tabStackOptions } from '@/features/stack-options';
import { useTheme } from '@/ui';
import { t } from '@/i18n';

const newTournament = () => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg' } });

// Static / route-param header options only: the header is complete on the first frame.
export default function TournamentsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={tabStackOptions(colors)}>
      <Stack.Screen name="index" options={{ title: t('tournaments.header', 'Tournaments'), headerRight: () => <HeaderButton sf="plus" md="add" label={t('tournaments.newTournament', 'New Tournament')} onPress={newTournament} /> }} />
      <Stack.Screen
        name="[id]"
        options={({ route }) => {
          const p = (route.params ?? {}) as { id?: string; title?: string };
          return {
            title: p.title ?? '',
            headerLargeTitleEnabled: false,
            headerRight: () => <HeaderButton sf="pencil" md="edit" label="Edit tournament" onPress={() => router.push({ pathname: '/tournament-edit', params: { game: 'ptcg', id: p.id ?? '' } })} />,
          };
        }}
      />
    </Stack>
  );
}
