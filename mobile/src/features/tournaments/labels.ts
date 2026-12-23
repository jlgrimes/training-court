import { t } from '@/i18n';

// Mirrors components/tournaments/Category + Placement on the website (same stored values).
export const TOURNAMENT_CATEGORIES = ['online', 'local', 'challenge', 'cup', 'regional', 'international', 'world'] as const;
export type TournamentCategory = (typeof TOURNAMENT_CATEGORIES)[number];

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

export const TOURNAMENT_PLACEMENTS = ['champion', 'finalist', 't4', 't8', 't16', 't32', 't64', 't128', 't256', 't512', 't1024', 'dropped', 'no placement'] as const;

export function placementLabel(p: string | null | undefined): string | null {
  if (!p) return null;
  if (p === 'champion') return t('mobile.placement.champion', 'Champion');
  if (p === 'finalist') return t('mobile.placement.finalist', 'Finalist');
  if (p === 'dropped') return t('mobile.placement.dropped', 'Dropped');
  if (p === 'no placement') return t('mobile.placement.none', 'No placement');
  const m = /^t(\d+)$/.exec(p);
  return m ? t('mobile.placement.top', 'Top {n}', { n: m[1] }) : p;
}

export const MATCH_END_REASONS = ['ID', 'No show', 'Bye'] as const;
export type MatchEndReason = (typeof MATCH_END_REASONS)[number];

/** Display label for a stored match end reason (the stored values stay English, like the website). */
export function matchEndLabel(r: string | null | undefined): string | null {
  if (r === 'ID') return t('mobile.matchEnd.id', 'ID');
  if (r === 'No show') return t('mobile.matchEnd.noShow', 'No show');
  if (r === 'Bye') return t('mobile.matchEnd.bye', 'Bye');
  return r ?? null;
}

/** Same as the website's TournamentContainerClient: one past the highest round number, so a deleted round never makes the next one collide. */
export const nextRoundNumber = (rounds: { round_num: number }[]) => rounds.reduce((largest, r) => Math.max(largest, r.round_num), 0) + 1;
