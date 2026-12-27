import { Platform } from 'react-native';

/** Rows per battle-log page on Android (the oldest day of a page is always loaded in full). */
export const LOG_PAGE_SIZE = 50;

/**
 * Android loads the battle log history in pages as the list scrolls. iOS keeps loading the
 * whole (500-row capped) history at once, unchanged.
 */
export const usesPagedLogs = () => Platform.OS === 'android';
