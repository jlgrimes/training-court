// The math lives in packages/core so the Stats page and the app always agree. These are the website's names for it.
import { combineMatchupResults, type DeckMatchup } from '../../../packages/core/src/stats/matchups';

export {
  deckSummaries as flattenMatchupsToDeckSummary,
  gamesPlayed as getResultsLength,
  matchupRecord as getMatchupRecord,
  matchupWinRate as getMatchupWinRate,
} from '../../../packages/core/src/stats/matchups';

export const getTotalDeckMatchupResult = (deckMatchup: DeckMatchup) => combineMatchupResults(Object.values(deckMatchup));
