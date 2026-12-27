import type { TournamentCategory } from '@training-court/core';

import { t } from '@/i18n';

// Display names for the values in packages/core/src/tournaments/options.ts.
const categoryLabels: Record<TournamentCategory, () => string> = {
  online: () => t('mobile.category.online', 'Online'),
  local: () => t('mobile.category.local', 'Locals'),
  challenge: () => t('mobile.category.challenge', 'Challenge'),
  cup: () => t('mobile.category.cup', 'Cup'),
  regional: () => t('mobile.category.regional', 'Regionals'),
  international: () => t('mobile.category.international', 'Internationals'),
  world: () => t('mobile.category.world', 'Worlds'),
};

export const categoryLabel = (c: string | null | undefined) => (c ? (categoryLabels[c as TournamentCategory]?.() ?? c) : null);

export function placementLabel(p: string | null | undefined): string | null {
  if (!p) return null;
  if (p === 'champion') return t('mobile.placement.champion', 'Champion');
  if (p === 'finalist') return t('mobile.placement.finalist', 'Finalist');
  if (p === 'dropped') return t('mobile.placement.dropped', 'Dropped');
  if (p === 'no placement') return t('mobile.placement.none', 'No placement');
  const m = /^t(\d+)$/.exec(p);
  return m ? t('mobile.placement.top', 'Top {n}', { n: m[1] }) : p;
}

/** Display label for a stored match end reason (the stored values stay English, like the website). */
export function matchEndLabel(r: string | null | undefined): string | null {
  if (r === 'ID') return t('mobile.matchEnd.id', 'ID');
  if (r === 'No show') return t('mobile.matchEnd.noShow', 'No show');
  if (r === 'Bye') return t('mobile.matchEnd.bye', 'Bye');
  return r ?? null;
}
