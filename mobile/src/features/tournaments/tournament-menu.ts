import { router } from 'expo-router';
import { ActionSheetIOS, Alert, Platform } from 'react-native';

import { t } from '@/i18n';

/** The tournament's more menu (three dots, like the battle log's): Edit tournament, and Notes in a sheet. */
export function showTournamentMenu(id: string) {
  const edit = t('mobile.tournaments.edit', 'Edit tournament');
  const notes = t('battleLogs.notes.title', 'Notes');
  const cancel = t('common.cancel', 'Cancel');
  const run = (i: number) => {
    if (i === 0) router.push({ pathname: '/tournament-edit', params: { game: 'ptcg', id } });
    else if (i === 1) router.push({ pathname: '/notes-edit', params: { kind: 'tournament', id } });
  };
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ options: [edit, notes, cancel], cancelButtonIndex: 2 }, run);
    return;
  }
  Alert.alert(t('mobile.logs.more', 'More options'), undefined, [
    { text: cancel, style: 'cancel' },
    { text: edit, onPress: () => run(0) },
    { text: notes, onPress: () => run(1) },
  ], { cancelable: true });
}
