import { sortMatchupResults } from "../../../../packages/core/src/stats/matchups";
import { getTotalDeckMatchupResult } from "../Matchups.utils";
import { MatchupsSortBy, MatchupsSortState, MatchupsSortType } from "./sort.types";
import { DeckMatchup } from "../Matchups.types";

export { sortMatchupResults };

export const sortDeckMatchups = (sortBy: MatchupsSortBy, sortType: MatchupsSortType) => (a: [string, DeckMatchup], b: [string, DeckMatchup]) => {
  const totalResultA = getTotalDeckMatchupResult(a[1]);
  const totalResultB = getTotalDeckMatchupResult(b[1]);

  return sortMatchupResults(sortBy, sortType)([a[0], totalResultA], [b[0], totalResultB]);
}

export const stringifySort = (sort: MatchupsSortState) => {
  const sortBy = sort.by === 'amount-played' ? 'Amount played' : sort.by === 'last-played' ? 'Last played': sort.by === 'win-rate' ? 'Win rate' : '';
  const sortType = sort.type === 'asc' ? 'ascending' : 'descending';

  return `${sortBy}, ${sortType}`
}