import { Alert } from 'react-native';

import { haptics } from '@/ui';
import { t } from '@/i18n';

/** Native destructive confirmation (UIAlertController on iOS, Material dialog on Android). */
export function confirmDelete(title: string, message: string, onConfirm: () => void) {
  haptics.tap();
  Alert.alert(title, message, [
    { text: t('common.cancel', 'Cancel'), style: 'cancel' },
    { text: t('mobile.common.delete', 'Delete'), style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Android row actions: a long press opens a Material dialog with Edit and Delete (Delete still
 * asks for confirmation). Replaces the old swipe-to-reveal tray. iOS keeps native .swipeActions.
 */
export function showRowActions({ title, editLabel = t('mobile.common.edit', 'Edit'), onEdit, onDelete, deleteTitle, deleteMessage }: { title: string; editLabel?: string; onEdit?: () => void; onDelete?: () => void; deleteTitle: string; deleteMessage: string }) {
  if (!onEdit && !onDelete) return;
  haptics.tap();
  Alert.alert(
    title,
    undefined,
    [
      { text: t('common.cancel', 'Cancel'), style: 'cancel' as const },
      ...(onEdit ? [{ text: editLabel, onPress: onEdit }] : []),
      ...(onDelete ? [{ text: t('mobile.common.delete', 'Delete'), style: 'destructive' as const, onPress: () => confirmDelete(deleteTitle, deleteMessage, onDelete) }] : []),
    ],
    { cancelable: true },
  );
}
