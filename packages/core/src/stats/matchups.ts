// Matchup statistics, shared by the website's Stats page (/ptcg/stats, components/premium/matchups)
// and the app's Stats tab. Input rows are what the get_authenticated_user_matchup_aggregates_v1 RPC returns.

import { normalizeArchetype } from '../archetype/archetype.utils';

/** [wins, losses, ties] */
export type ResultTriple = [number, number, number];

export type MatchupResult = {
  total: ResultTriple;
  goingFirst: ResultTriple;
  goingSecond: ResultTriple;
  lastPlayed: Date;
};

/** opponent deck -> result */
export type DeckMatchup = Record<string, MatchupResult>;
/** my deck -> opponent deck -> result */
export type Matchups = Record<string, DeckMatchup>;

export type MatchupAggregateRow = {
  source: string;
  deck: string;
  decklist_id: string | null;
  opp_deck: string;
  format: string;
  wins: number;
  losses: number;
  ties: number;
  going_first_wins: number;
  going_first_losses: number;
  going_first_ties: number;
  going_second_wins: number;
  going_second_losses: number;
  going_second_ties: number;
  last_played: string;
};

/** Website source filter values (MatchupsOverview toggle group). */
export const MATCHUP_SOURCES = ['Battle Logs', 'Tournament Rounds'] as const;
export type MatchupSource = (typeof MATCHUP_SOURCES)[number];

export type MatchupFilter = {
  sources: readonly string[];
  /** null or 'All' for every format. */
  format: string | null;
  decklistId?: string | null;
};

const EMPTY = (): MatchupResult => ({ total: [0, 0, 0], goingFirst: [0, 0, 0], goingSecond: [0, 0, 0], lastPlayed: new Date(0) });

/** Same filter as the website's filteredRowsSelector. */
export function filterMatchupRows(rows: MatchupAggregateRow[], filter: MatchupFilter): MatchupAggregateRow[] {
  if (filter.sources.length === 0) return [];
  return rows.filter(
    (r) =>
      filter.sources.includes(r.source) &&
      (filter.format == null || filter.format === 'All' || r.format === filter.format) &&
      (!filter.decklistId || r.decklist_id === filter.decklistId),
  );
}

/** Same as the website's convertAggregatesToMatchups. */
export function aggregatesToMatchups(rows: MatchupAggregateRow[]): Matchups {
  const out: Matchups = {};
  for (const row of rows) {
    // "Greninja Mega,dudunsparce" and "greninja-mega,dudunsparce" are the same deck.
    const myDeck = normalizeArchetype(row.deck);
    const oppDeck = normalizeArchetype(row.opp_deck);
    const deck = (out[myDeck] ??= {});
    const e = deck[oppDeck] ?? EMPTY();
    const last = new Date(row.last_played);
    deck[oppDeck] = {
      total: [e.total[0] + row.wins, e.total[1] + row.losses, e.total[2] + row.ties],
      goingFirst: [e.goingFirst[0] + row.going_first_wins, e.goingFirst[1] + row.going_first_losses, e.goingFirst[2] + row.going_first_ties],
      goingSecond: [e.goingSecond[0] + row.going_second_wins, e.goingSecond[1] + row.going_second_losses, e.goingSecond[2] + row.going_second_ties],
      lastPlayed: last.getTime() > e.lastPlayed.getTime() ? last : e.lastPlayed,
    };
  }
  return out;
}

export function combineMatchupResults(results: MatchupResult[]): MatchupResult {
  const s = EMPTY();
  for (const r of results) {
    for (const k of ['total', 'goingFirst', 'goingSecond'] as const) for (let i = 0; i < 3; i++) s[k][i] += r[k][i];
    if (r.lastPlayed.getTime() > s.lastPlayed.getTime()) s.lastPlayed = r.lastPlayed;
  }
  return s;
}

/** One row per deck with all its matchups summed (website flattenMatchupsToDeckSummary). */
export function deckSummaries(matchups: Matchups): [string, MatchupResult][] {
  return Object.entries(matchups).map(([deck, opps]) => [deck, combineMatchupResults(Object.values(opps))]);
}

export const gamesPlayed = (r: ResultTriple) => r[0] + r[1] + r[2];

/** Ties count as a third of a win, like the website. NaN when no games. */
export const matchupWinRate = (r: ResultTriple) => (r[0] + r[2] / 3) / gamesPlayed(r);

/** "W-L", or "W-L-T" when there are ties. */
export const matchupRecord = (r: ResultTriple) => (r[2] === 0 ? r[0] + '-' + r[1] : r.join('-'));

export type Favorability = 'highly-favorable' | 'favorable' | 'even' | 'unfavorable' | 'highly-unfavorable';

/** Website MatchupsTable thresholds. */
export function winRateFavorability(winRate: number): Favorability {
  if (winRate >= 0.7) return 'highly-favorable';
  if (winRate >= 0.55) return 'favorable';
  if (winRate <= 0.3) return 'highly-unfavorable';
  if (winRate <= 0.45) return 'unfavorable';
  return 'even';
}

/** "57.14%", or null when no games (the website shows "-"). */
export function formatWinRate(r: ResultTriple): string | null {
  if (gamesPlayed(r) === 0) return null;
  return (matchupWinRate(r) * 100).toFixed(2) + '%';
}

export type MatchupsSortBy = 'last-played' | 'win-rate' | 'amount-played';
export type MatchupsSortType = 'asc' | 'desc';

/** Website sortMatchupResults. Default on the website: amount-played, desc. */
export const sortMatchupResults =
  (by: MatchupsSortBy, type: MatchupsSortType) =>
  (a: [string, MatchupResult], b: [string, MatchupResult]): number => {
    const dir = type === 'asc' ? 1 : -1;
    switch (by) {
      case 'win-rate':
        return dir * (matchupWinRate(a[1].total) - matchupWinRate(b[1].total));
      case 'last-played':
        return dir * (a[1].lastPlayed.getTime() - b[1].lastPlayed.getTime());
      case 'amount-played':
        return dir * (gamesPlayed(a[1].total) - gamesPlayed(b[1].total));
    }
  };

/** Distinct formats present in the rows. */
export const matchupFormats = (rows: MatchupAggregateRow[]) => Array.from(new Set(rows.map((r) => r.format).filter(Boolean)));

/** One game, before aggregation (website MatchupRow). */
export type MatchupRow = {
  source: string;
  deck: string;
  decklist_id?: string | null;
  opp_deck: string;
  result: string;
  match_end_reason: string;
  turn_order: string;
  date: string;
  format: string;
};

const IMMEDIATE_MATCH_END_REASONS = new Set(['ID', 'No show', 'Bye']);
/** IDs, no-shows and byes never count toward matchups (website isImmediateMatchEndReason). */
export const isImmediateMatchEndReason = (reason: string | null | undefined) => !!reason && IMMEDIATE_MATCH_END_REASONS.has(reason);

/**
 * Same grouping as the website's aggregateMatchupRows and the aggregates RPC. Games with no deck set
 * (a tournament whose deck was never picked) are kept under deck '' — the Stats tab shows them as
 * the unknown deck — instead of vanishing (feedback 973, 1055).
 */
export function aggregateMatchupRows(rows: MatchupRow[]): MatchupAggregateRow[] {
  const grouped = new Map<string, MatchupAggregateRow>();
  for (const row of rows) {
    if (isImmediateMatchEndReason(row.match_end_reason)) continue;
    const decklistId = row.decklist_id ?? null;
    const key = JSON.stringify([row.source, row.deck, decklistId, row.opp_deck, row.format]);
    const a: MatchupAggregateRow = grouped.get(key) ?? {
      source: row.source, deck: row.deck, decklist_id: decklistId, opp_deck: row.opp_deck, format: row.format,
      wins: 0, losses: 0, ties: 0,
      going_first_wins: 0, going_first_losses: 0, going_first_ties: 0,
      going_second_wins: 0, going_second_losses: 0, going_second_ties: 0,
      last_played: row.date,
    };
    const r = row.result === 'W' ? 'wins' : row.result === 'L' ? 'losses' : 'ties';
    a[r] += 1;
    if (row.turn_order === '1') a[('going_first_' + r) as 'going_first_wins'] += 1;
    else if (row.turn_order === '2') a[('going_second_' + r) as 'going_second_wins'] += 1;
    if (new Date(row.date).getTime() > new Date(a.last_played).getTime()) a.last_played = row.date;
    grouped.set(key, a);
  }
  return Array.from(grouped.values());
}

/**
 * Game rows the aggregates RPC reads: every battle log, plus every game of every tournament round
 * (the tournament's deck vs the round's opponent deck, the tournament's date and format).
 * Used by offline sources (demo data, tests); signed-in users get the RPC's result.
 */
export function matchupRowsFromHistory(
  logs: { archetype: string | null; opp_archetype: string | null; result: string | null; turn_order: string | null; created_at: string; format: string | null; decklist_id?: string | null }[],
  tournaments: { id: string; deck?: string | null; decklist_id?: string | null; date_from: string; format: string | null }[],
  rounds: { tournament: string; deck: string | null; result: string[]; turn_orders?: string[] | null; match_end_reason?: string | null }[],
): MatchupRow[] {
  const out: MatchupRow[] = logs.map((l) => ({
    source: 'Battle Logs', deck: l.archetype ?? '', decklist_id: l.decklist_id ?? null, opp_deck: l.opp_archetype ?? '',
    result: l.result ?? '', match_end_reason: '', turn_order: l.turn_order ?? '', date: l.created_at, format: l.format ?? '',
  }));
  const byId = new Map(tournaments.map((t) => [t.id, t]));
  for (const r of rounds) {
    const t = byId.get(r.tournament);
    if (!t) continue;
    r.result.forEach((result, i) =>
      out.push({
        source: 'Tournament Rounds', deck: t.deck ?? '', decklist_id: t.decklist_id ?? null, opp_deck: r.deck ?? '',
        result, match_end_reason: r.match_end_reason ?? '', turn_order: r.turn_orders?.[i] ?? '', date: t.date_from, format: t.format ?? '',
      }),
    );
  }
  return out;
}
