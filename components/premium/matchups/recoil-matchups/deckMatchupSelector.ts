import { selector } from "recoil";
import { MatchupAggregateRow, MatchupResult, Matchups } from "../Matchups.types";
import { flattenMatchupsToDeckSummary, getTotalDeckMatchupResult } from "../Matchups.utils";
import {
	decklistFilterAtom,
	formatFilterAtom,
	rawMatchupsAtom,
	sourceFilterAtom,
} from "./deckMatchupAtom";
import { convertAggregatesToMatchups } from "../CombinedMatchups/CombinedMatchups.utils";
import { filterMatchupRows } from "../../../../packages/core/src/stats/matchups";

// export const deckMatchupsSelector = selector<[string, MatchupResult][]>({
//   key: 'deckMatchupsSelector',
//   get: ({ get }) => {
//     const matchups = get(deckMatchupsAtom);
//     if (!matchups) return [];

//     return Object.entries(matchups).map(([deck, deckMatchup]) => {
//       const result: [string, MatchupResult] = [
//         deck,
//         getTotalDeckMatchupResult(deckMatchup),
//       ];
//       return result;
//     });
//   },
// });

/** Rows filtered by source + format (cheap) */
export const filteredRowsSelector = selector<MatchupAggregateRow[] | null>({
	key: "filteredRowsSelector",
	get: ({ get }) => {
		const rows = get(rawMatchupsAtom);
		const sources = get(sourceFilterAtom);
		const fmt = get(formatFilterAtom);
		const decklistId = get(decklistFilterAtom);

		if (!rows) return null;
		return filterMatchupRows(rows, { sources, format: fmt, decklistId });
	},
});

/** Deck -> matchup data (heavier) */
export const transformedMatchupsSelector = selector<Matchups | null>({
	key: "transformedMatchupsSelector",
	get: ({ get }) => {
		const filtered = get(filteredRowsSelector);
		if (!filtered) return null;
		return convertAggregatesToMatchups(filtered);
	},
});

/** Flattened summaries for the table */
export const deckSummariesSelector = selector({
	key: "deckSummariesSelector",
	get: ({ get }) => {
		const transformed = get(transformedMatchupsSelector);
		if (!transformed) return [];
		return flattenMatchupsToDeckSummary(transformed);
	},
});
