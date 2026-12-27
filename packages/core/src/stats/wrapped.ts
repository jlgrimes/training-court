// TC Wrapped: one player's year, from battle logs and tournaments. Pure math, no UI or fetching.
// Deck and matchup records count games the way the Stats tab does (IDs, no-shows and byes don't count).

import { normalizeArchetype } from '../archetype/archetype.utils';
import { isImmediateMatchEndReason } from '../tournaments/options';
import { getRecordObj } from '../tournaments/record';
import { gamesPlayed, matchupRowsFromHistory, matchupWinRate, type ResultTriple } from './matchups';

export interface WrappedLog {
  archetype: string | null;
  opp_archetype: string | null;
  result: string | null;
  turn_order: string | null;
  created_at: string;
  format: string | null;
}

export interface WrappedTournament {
  id: string;
  name: string;
  date_from: string;
  date_to: string;
  category: string | null;
  placement: string | null;
  format: string | null;
  deck: string | null;
}

export interface WrappedRound {
  tournament: string;
  deck: string | null;
  result: string[];
  turn_orders: string[] | null;
  match_end_reason: string | null;
}

export interface WrappedDeck {
  deck: string;
  record: ResultTriple;
  games: number;
  /** 0-1, ties as a third of a win (same as Stats). */
  winRate: number;
  events: number;
}

export interface WrappedFinish {
  id: string;
  name: string;
  date: string;
  category: string | null;
  placement: string;
  deck: string | null;
  /** Match record at the event. */
  record: ResultTriple;
}

export interface Wrapped {
  year: number;
  games: number;
  record: ResultTriple;
  /** Games per month, January first. */
  months: number[];
  /** Every deck played, most games first. */
  decks: WrappedDeck[];
  bestMatchup: WrappedDeck | null;
  nemesis: WrappedDeck | null;
  mostFaced: WrappedDeck | null;
  tournaments: {
    events: number;
    rounds: number;
    /** Match record across every round, like the record on each tournament. */
    record: ResultTriple;
    categories: { category: string; events: number }[];
    /** Placements worth showing, best first. */
    finishes: WrappedFinish[];
    wins: number;
    topEights: number;
  } | null;
  logs: {
    games: number;
    record: ResultTriple;
    activeDays: number;
    longestStreak: number;
    busiestDay: { date: string; games: number };
  } | null;
}

/** A matchup needs this many games before it can be called the best or the worst one. */
export const WRAPPED_MIN_MATCHUP_GAMES = 5;

// How much a finish is worth, so a Top 64 at Regionals can outrank winning locals but not winning a Cup.
const CATEGORY_WEIGHT: Record<string, number> = { world: 12, international: 10, regional: 8, cup: 2, challenge: 1.2, online: 1, local: 0.8 };
const PLACEMENT_WEIGHT: Record<string, number> = { champion: 1, finalist: 0.8, t4: 0.65, t8: 0.5, t16: 0.4, t32: 0.32, t64: 0.25, t128: 0.2, t256: 0.16, t512: 0.12, t1024: 0.08 };
const TOP_EIGHT = new Set(['champion', 'finalist', 't4', 't8']);

const finishValue = (f: { category: string | null; placement: string }) => (CATEGORY_WEIGHT[f.category ?? ''] ?? 0.8) * (PLACEMENT_WEIGHT[f.placement] ?? 0);

const add = (r: ResultTriple, result: string) => {
  r[result === 'W' ? 0 : result === 'L' ? 1 : 2] += 1;
};

/** The player's calendar day (YYYY-MM-DD) for a moment in time. */
export const localDay = (at: string | Date) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Wrapped covers January 1 through today, and never runs past December 31. `day` is YYYY-MM-DD, or an ISO date starting with it. */
export const isWrappedDay = (day: string, year: number, today = new Date()) => day.slice(0, 4) === String(year) && day.slice(0, 10) <= localDay(today);

const summarize = (map: Map<string, ResultTriple>, events: Map<string, number>): WrappedDeck[] =>
  [...map]
    .map(([deck, record]) => ({ deck, record, games: gamesPlayed(record), winRate: matchupWinRate(record), events: events.get(deck) ?? 0 }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate || (a.deck < b.deck ? -1 : 1));

export function buildWrapped(year: number, allLogs: WrappedLog[], allTournaments: WrappedTournament[], allRounds: WrappedRound[], today = new Date()): Wrapped {
  // Logs belong to the player's local day; tournament dates are plain calendar days.
  const logs = allLogs.filter((l) => isWrappedDay(localDay(l.created_at), year, today));
  const tournaments = allTournaments.filter((t) => isWrappedDay(t.date_from, year, today));
  const ids = new Set(tournaments.map((t) => t.id));
  const rounds = allRounds.filter((r) => ids.has(r.tournament));

  const months = Array<number>(12).fill(0);
  const record: ResultTriple = [0, 0, 0];
  const mine = new Map<string, ResultTriple>();
  const theirs = new Map<string, ResultTriple>();
  const tally = (map: Map<string, ResultTriple>, deck: string, result: string) => {
    if (!deck) return;
    const r = map.get(deck) ?? [0, 0, 0];
    add(r, result);
    map.set(deck, r);
  };
  for (const row of matchupRowsFromHistory(logs, tournaments, rounds)) {
    if (isImmediateMatchEndReason(row.match_end_reason) || !['W', 'L', 'T'].includes(row.result)) continue;
    add(record, row.result);
    months[row.source === 'Battle Logs' ? new Date(row.date).getMonth() : Number(row.date.slice(5, 7)) - 1] += 1;
    tally(mine, normalizeArchetype(row.deck), row.result);
    tally(theirs, normalizeArchetype(row.opp_deck), row.result);
  }

  const events = new Map<string, number>();
  for (const t of tournaments) {
    const deck = normalizeArchetype(t.deck);
    if (deck) events.set(deck, (events.get(deck) ?? 0) + 1);
  }
  const faced = summarize(theirs, new Map());
  const ranked = faced.filter((m) => m.games >= WRAPPED_MIN_MATCHUP_GAMES).sort((a, b) => b.winRate - a.winRate || b.games - a.games);
  const best = ranked.length >= 2 ? ranked[0] : null;
  const worst = ranked.length >= 2 ? ranked[ranked.length - 1] : null;

  return {
    year,
    games: gamesPlayed(record),
    record,
    months,
    decks: summarize(mine, events),
    bestMatchup: best && worst && best.winRate > worst.winRate ? best : null,
    nemesis: best && worst && best.winRate > worst.winRate ? worst : null,
    mostFaced: faced[0] ?? null,
    tournaments: tournaments.length ? tournamentYear(tournaments, rounds) : null,
    logs: logs.length ? logYear(logs) : null,
  };
}

function tournamentYear(tournaments: WrappedTournament[], rounds: WrappedRound[]): Wrapped['tournaments'] {
  const byEvent = new Map<string, WrappedRound[]>();
  for (const r of rounds) byEvent.set(r.tournament, [...(byEvent.get(r.tournament) ?? []), r]);
  const triple = (list: WrappedRound[]): ResultTriple => {
    const r = getRecordObj(list);
    return [r.wins, r.losses, r.ties];
  };
  const categories = new Map<string, number>();
  for (const t of tournaments) if (t.category) categories.set(t.category, (categories.get(t.category) ?? 0) + 1);
  const finishes = tournaments
    .filter((t): t is WrappedTournament & { placement: string } => !!t.placement && t.placement in PLACEMENT_WEIGHT)
    .map((t) => ({ id: t.id, name: t.name, date: t.date_from, category: t.category, placement: t.placement, deck: t.deck, record: triple(byEvent.get(t.id) ?? []) }))
    .sort((a, b) => finishValue(b) - finishValue(a) || (a.date < b.date ? 1 : -1));
  return {
    events: tournaments.length,
    rounds: rounds.length,
    record: triple(rounds),
    categories: [...categories].map(([category, n]) => ({ category, events: n })).sort((a, b) => b.events - a.events),
    finishes,
    wins: finishes.filter((f) => f.placement === 'champion').length,
    topEights: finishes.filter((f) => TOP_EIGHT.has(f.placement)).length,
  };
}

function logYear(logs: WrappedLog[]): Wrapped['logs'] {
  const days = new Map<string, number>();
  const record: ResultTriple = [0, 0, 0];
  let streak = 0;
  let longestStreak = 0;
  for (const l of [...logs].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    const day = localDay(l.created_at);
    days.set(day, (days.get(day) ?? 0) + 1);
    if (l.result !== 'W' && l.result !== 'L' && l.result !== 'T') continue;
    add(record, l.result);
    streak = l.result === 'W' ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }
  const [date, games] = [...days].reduce((a, b) => (b[1] > a[1] ? b : a));
  return { games: logs.length, record, activeDays: days.size, longestStreak, busiestDay: { date, games } };
}
