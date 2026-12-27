import { MatchupAggregateRow, Matchups } from "../Matchups.types";
import { tournamentFormats } from "@/components/tournaments/Format/tournament-format.types";
import { aggregatesToMatchups } from '../../../../packages/core/src/stats/matchups';

/** Mirrors get_authenticated_user_matchup_aggregates_v1. Shared with the app. */
export { aggregateMatchupRows } from '../../../../packages/core/src/stats/matchups';

/**
 * Key for games whose deck was never set (a tournament with no deck picked, or a round with no
 * opponent deck). Sprite renders it as the "?" icon, and a non-empty key lets the row open its
 * detail view like any other deck.
 */
export const UNKNOWN_DECK = 'unknown';

export const convertAggregatesToMatchups = (rows: MatchupAggregateRow[]): Matchups => aggregatesToMatchups(rows, UNKNOWN_DECK);

/**
 * Format filter options for the Stats page: the formats that actually appear in the player's games,
 * known formats in their usual order first, then anything else (e.g. the legacy 'Standard' that old
 * logs were saved with) alphabetically. A fixed list hid those games behind "All formats".
 */
export const getMatchupFormatOptions = (rows: Pick<MatchupAggregateRow, 'format'>[]): string[] => {
  const present = new Set(rows.map((row) => row.format).filter(Boolean));
  const known: string[] = tournamentFormats.filter((format) => present.has(format));
  const other = Array.from(present).filter((format) => !known.includes(format)).sort();
  return [...known, ...other];
};
