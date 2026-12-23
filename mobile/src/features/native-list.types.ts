import type { ReactElement, ReactNode } from 'react';

export type NativeListSection<T> = { key: string; title?: string; trailing?: string; data: T[] };

/**
 * A list of tappable result rows with Edit / Delete swipe actions and a delete confirmation.
 * iOS: SwiftUI List (native swipeActions, confirmationDialog, refreshable, row backgrounds).
 * Android / web: React Native ScrollView with gesture-handler swipe rows.
 */
export interface NativeListProps<T> {
  sections: NativeListSection<T>[];
  keyOf: (item: T) => string;
  /** Row content only (no card / press handling): the list draws the row, its fill and its actions. */
  renderRow: (item: T) => ReactElement;
  /** W / L / T tints the row with the website fills. */
  resultOf?: (item: T) => string | null | undefined;
  labelOf: (item: T) => string;
  onPress: (item: T) => void;
  onPressIn?: (item: T) => void;
  onEdit?: (item: T) => void;
  editLabel?: string;
  onDelete?: (item: T) => void;
  deleteTitle: (item: T) => string;
  deleteMessage: (item: T) => string;
  /** RN content above the first section (summary cards, buttons) and below the last. */
  header?: ReactNode;
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => Promise<unknown>;
  selectedId?: string | null;
  /** Rows are outlined cards (border, radius, surface fill) instead of full-width result fills. */
  cardRows?: boolean;
  /**
   * The row content draws its own fill, padding, dividers and first/last rounding (shared tournament round rows),
   * so the list only hosts it: no fill, padding, separators or corner rounding of its own.
   */
  selfStyledRows?: boolean;
  /** Show visible dividers between rows (native list separators on iOS). */
  separators?: boolean;
  edges?: ('left' | 'right')[];
  /** Android: called near the end of the list to load the next page (the iOS list ignores it). */
  onEndReached?: () => void;
  /** Android: spinner below the last row while the next page loads (the iOS list ignores it). */
  loadingMore?: boolean;
}
