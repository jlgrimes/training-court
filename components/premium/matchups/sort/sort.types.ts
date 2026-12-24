import type { MatchupsSortBy, MatchupsSortType } from "../../../../packages/core/src/stats/matchups";

export type { MatchupsSortBy, MatchupsSortType };
export type MatchupsSortState = {
  by: MatchupsSortBy;
  type: MatchupsSortType;
}
