// Values stored on tournaments and rounds. Each app translates and styles them itself.

export const TOURNAMENT_CATEGORIES = ['online', 'local', 'challenge', 'cup', 'regional', 'international', 'world'] as const;
export type TournamentCategory = (typeof TOURNAMENT_CATEGORIES)[number];

/** Best finish first. */
export const TOURNAMENT_PLACEMENTS = ['champion', 'finalist', 't4', 't8', 't16', 't32', 't64', 't128', 't256', 't512', 't1024', 'dropped', 'no placement'] as const;
export type TournamentPlacement = (typeof TOURNAMENT_PLACEMENTS)[number];

/** Rounds that ended without being played out. */
export const MATCH_END = { ID: 'ID', NO_SHOW: 'No show', BYE: 'Bye' } as const;
export type MatchEndReason = (typeof MATCH_END)[keyof typeof MATCH_END];
export const MATCH_END_REASONS: readonly MatchEndReason[] = [MATCH_END.ID, MATCH_END.NO_SHOW, MATCH_END.BYE];

/** IDs, no-shows and byes never count toward matchups. */
export const isImmediateMatchEndReason = (reason: string | null | undefined) => (MATCH_END_REASONS as readonly (string | null | undefined)[]).includes(reason);

/** The result saved with a match end reason: an ID is a tie, a no show or bye is a win, a played round starts empty. */
export const matchEndResult = (reason: string | null | undefined): string[] =>
  reason === MATCH_END.ID ? ['T'] : isImmediateMatchEndReason(reason) ? ['W'] : [];

/** Whether game `pos` (0-2) of a best of three can't be filled in yet, or isn't needed. */
export function isGameLocked(result: readonly string[], pos: number, endedEarly: boolean): boolean {
  if (pos >= 1 && (result[0] === 'T' || endedEarly)) return true;
  if (pos === 1) return result.length < 1;
  if (pos === 2) return result.length < 2 || result[0] === result[1];
  return false;
}

/** One past the highest round number, so a deleted round never makes the next one collide. */
export const nextRoundNumber = (rounds: readonly { round_num: number }[]) => rounds.reduce((largest, round) => Math.max(largest, round.round_num), 0) + 1;

/** Tournament dates are stored as the picked calendar day at 12:00 UTC, so they never shift across time zones. */
export const toUtcNoon = (date: Date) => new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)).toISOString();
