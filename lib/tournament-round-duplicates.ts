// Exact duplicate tournament rounds (feedback 906, 910, 936, 943, 967, 1005, 1026, 1044).
//
// Before rounds were unique per (tournament, round number), a double submit, a stale tab or a second
// device could save the same round more than once, and every copy counted toward the record. Until the
// database is cleaned up, clients hide the copies: a row with the same tournament, round number, games,
// opponent deck, turn orders and end reason as an earlier row is the same round saved again. Rows that
// share a number but differ in any of those are separate results and stay visible.
//
// The key is the cleanup migration's partition (tournament, round_num, deck, result, match_end_reason,
// turn_orders) and the earliest row wins (created_at, then id), so clients hide exactly the rows that
// migration would delete. Same logic in packages/core/src/tournaments/round-duplicates.ts (mobile).

/** The columns that decide whether two rounds are copies, plus id/created_at to pick the one to keep. */
export interface RoundCopyFields {
  id: string;
  created_at: string;
  tournament: string;
  round_num: number;
  result: string[] | null;
  deck: string | null;
  turn_orders: string[] | null;
  match_end_reason: string | null;
}

/** Select these (or '*') before collapsing; a missing column would merge rounds that differ in it. */
export const ROUND_COPY_COLUMNS = 'id,created_at,tournament,round_num,result,deck,turn_orders,match_end_reason';

const copyKey = (round: RoundCopyFields) =>
  JSON.stringify([
    round.tournament,
    Number(round.round_num),
    round.result ?? null,
    round.deck ?? null,
    round.turn_orders ?? null,
    round.match_end_reason ?? null,
  ]);

const savedFirst = (a: RoundCopyFields, b: RoundCopyFields) => {
  const at = Date.parse(a.created_at);
  const bt = Date.parse(b.created_at);
  if (at !== bt && !Number.isNaN(at) && !Number.isNaN(bt)) return at < bt;
  // Same millisecond: Postgres keeps microseconds, and same-format timestamps sort as text.
  if (a.created_at !== b.created_at) return a.created_at < b.created_at;
  return a.id < b.id;
};

/** The rounds without their exact copies: the first saved row of each copy group stays, in input order. */
export function collapseExactDuplicateRounds<T extends RoundCopyFields>(rounds: readonly T[]): T[] {
  const kept = new Map<string, T>();
  for (const round of rounds) {
    const key = copyKey(round);
    const current = kept.get(key);
    if (!current || savedFirst(round, current)) kept.set(key, round);
  }
  if (kept.size === rounds.length) return [...rounds];
  return rounds.filter((round) => kept.get(copyKey(round)) === round);
}

/**
 * Ids of the round and every exact copy of it in `rounds` (the round itself first). Edits and deletes
 * go to all of them, so a hidden copy never reappears as a second, different round.
 */
export function exactRoundCopyIds(rounds: readonly RoundCopyFields[], roundId: string): string[] {
  const round = rounds.find((r) => r.id === roundId);
  if (!round) return [roundId];
  const key = copyKey(round);
  return [roundId, ...rounds.filter((r) => r.id !== roundId && copyKey(r) === key).map((r) => r.id)];
}
