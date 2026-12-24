import { getMatchupWinRate } from "../Matchups.utils";
import { MatchupRow } from "../Matchups.types";
import {
  aggregateMatchupRows,
  convertAggregatesToMatchups,
  getMatchupFormatOptions,
  UNKNOWN_DECK,
} from "./CombinedMatchups.utils";

const buildTournamentRow = (
  overrides: Partial<MatchupRow>
): MatchupRow => ({
  source: "Tournament Rounds",
  deck: "Gardevoir ex",
  decklist_id: null,
  opp_deck: "Charizard ex",
  result: "L",
  match_end_reason: "",
  turn_order: "1",
  date: "2026-01-01",
  format: "Standard",
  ...overrides,
});

describe("convertAggregatesToMatchups", () => {
  it("excludes immediate match ends from matchup totals and win rate", () => {
    const matchups = convertAggregatesToMatchups(aggregateMatchupRows([
      buildTournamentRow({
        result: "W",
        match_end_reason: "",
        date: "2026-01-01",
      }),
      buildTournamentRow({
        result: "L",
        match_end_reason: "",
        turn_order: "2",
        date: "2026-01-02",
      }),
      buildTournamentRow({
        result: "T",
        match_end_reason: "",
        turn_order: "",
        date: "2026-01-03",
      }),
      buildTournamentRow({
        result: "T",
        match_end_reason: "ID",
        turn_order: "",
        date: "2026-01-04",
      }),
      buildTournamentRow({
        result: "W",
        match_end_reason: "Bye",
        turn_order: "",
        date: "2026-01-05",
      }),
      buildTournamentRow({
        result: "W",
        match_end_reason: "No show",
        turn_order: "",
        date: "2026-01-06",
      }),
    ]));

    const result = matchups["gardevoir-ex"]["charizard-ex"];

    expect(result.total).toEqual([1, 1, 1]);
    expect(result.goingFirst).toEqual([1, 0, 0]);
    expect(result.goingSecond).toEqual([0, 1, 0]);
    expect(getMatchupWinRate(result.total)).toBeCloseTo(4 / 9);
  });

  it("preserves matchup totals when raw rows are aggregated for transport", () => {
    const rows = [
      buildTournamentRow({ result: "W", turn_order: "1", date: "2026-01-01T00:00:00.000Z" }),
      buildTournamentRow({ result: "L", turn_order: "2", date: "2026-01-03T00:00:00.000Z" }),
      buildTournamentRow({ result: "T", turn_order: "", date: "2026-01-02T00:00:00.000Z" }),
      buildTournamentRow({ result: "W", match_end_reason: "Bye", date: "2026-01-04T00:00:00.000Z" }),
    ];

    const matchups = convertAggregatesToMatchups(aggregateMatchupRows(rows));
    // Deck keys come out in the stored slug form (see the merge test below).
    const result = matchups["gardevoir-ex"]["charizard-ex"];

    expect(result.total).toEqual([1, 1, 1]);
    expect(result.goingFirst).toEqual([1, 0, 0]);
    expect(result.goingSecond).toEqual([0, 1, 0]);
    expect(result.lastPlayed).toEqual(new Date("2026-01-03T00:00:00.000Z"));
  });

  it("merges a hand-typed deck name with the picked deck (feedback 898)", () => {
    const rows = [
      buildTournamentRow({ source: "Battle Logs", deck: "greninja-mega,dudunsparce", opp_deck: "dragapult", result: "W", date: "2026-06-01T00:00:00.000Z" }),
      buildTournamentRow({ source: "Battle Logs", deck: "Greninja Mega,dudunsparce", opp_deck: "dragapult", result: "L", turn_order: "2", date: "2026-06-03T00:00:00.000Z" }),
    ];

    const matchups = convertAggregatesToMatchups(aggregateMatchupRows(rows));

    expect(Object.keys(matchups)).toEqual(["greninja-mega,dudunsparce"]);
    expect(matchups["greninja-mega,dudunsparce"]["dragapult"].total).toEqual([1, 1, 0]);
  });

  it("counts a tournament with no deck set as the unknown deck instead of dropping it (feedback 973, 1055)", () => {
    // Anonymized shape of a reporter's event: a deck was never picked, so every round's deck is ''.
    const rows = [
      buildTournamentRow({ deck: "", opp_deck: "dragapult", result: "W", date: "2026-10-17T00:00:00.000Z" }),
      buildTournamentRow({ deck: "", opp_deck: "dragapult", result: "L", turn_order: "2", date: "2026-10-17T00:00:00.000Z" }),
      buildTournamentRow({ deck: "", opp_deck: "", result: "W", date: "2026-10-17T00:00:00.000Z" }),
      buildTournamentRow({ deck: "", opp_deck: "", result: "T", match_end_reason: "ID", date: "2026-10-17T00:00:00.000Z" }),
    ];

    const matchups = convertAggregatesToMatchups(aggregateMatchupRows(rows));

    expect(Object.keys(matchups)).toEqual([UNKNOWN_DECK]);
    expect(matchups[UNKNOWN_DECK]["dragapult"].total).toEqual([1, 1, 0]);
    // A round with no opponent deck is keyed like the Sprite's "?" deck, never "".
    expect(matchups[UNKNOWN_DECK][UNKNOWN_DECK].total).toEqual([1, 0, 0]);
  });
});

describe("getMatchupFormatOptions", () => {
  it("lists the formats the player has games in, including legacy 'Standard' logs", () => {
    const options = getMatchupFormatOptions([
      { format: "Standard" },
      { format: "SVI-MEG" },
      { format: "" },
      { format: "TEF-DLR" },
      { format: "SVI-MEG" },
    ]);

    expect(options).toEqual(["TEF-DLR", "SVI-MEG", "Standard"]);
  });
});
