export type { DeckMatchup, MatchupAggregateRow, MatchupResult, MatchupRow, Matchups } from "../../../packages/core/src/stats/matchups";

export interface MatchupProps {
  userId: string | undefined;
  // if the drilldown switch shouldn't be there
  shouldDisableDrillDown?: boolean;
  // if the ability to filter by rounds shouldn't be there
  shouldDisableRoundGroup?: boolean;
}
