// Mirrors components/tournaments/Category + Placement on the website (same stored values).
export const TOURNAMENT_CATEGORIES = ['online', 'local', 'challenge', 'cup', 'regional', 'international', 'world'] as const;
export type TournamentCategory = (typeof TOURNAMENT_CATEGORIES)[number];

const categoryLabels: Record<TournamentCategory, string> = {
  online: 'Online',
  local: 'Locals',
  challenge: 'Challenge',
  cup: 'Cup',
  regional: 'Regionals',
  international: 'Internationals',
  world: 'Worlds',
};

export const categoryLabel = (c: string | null | undefined) => (c ? (categoryLabels[c as TournamentCategory] ?? c) : null);

export const TOURNAMENT_PLACEMENTS = ['champion', 'finalist', 't4', 't8', 't16', 't32', 't64', 't128', 't256', 't512', 't1024', 'dropped', 'no placement'] as const;

export function placementLabel(p: string | null | undefined): string | null {
  if (!p) return null;
  if (p === 'champion') return 'Champion';
  if (p === 'finalist') return 'Finalist';
  if (p === 'dropped') return 'Dropped';
  if (p === 'no placement') return 'No placement';
  const m = /^t(\d+)$/.exec(p);
  return m ? `Top ${m[1]}` : p;
}

export const MATCH_END_REASONS = ['ID', 'No show', 'Bye'] as const;
export type MatchEndReason = (typeof MATCH_END_REASONS)[number];

/** Same as the website's TournamentContainerClient: one past the highest round number, so a deleted round never makes the next one collide. */
export const nextRoundNumber = (rounds: { round_num: number }[]) => rounds.reduce((largest, r) => Math.max(largest, r.round_num), 0) + 1;
