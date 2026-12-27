/**
 * Shape of a row in the public.logs table (mirrors database.types.ts so this package has no app imports).
 */
export interface LogRow {
  archetype: string | null;
  created_at: string;
  decklist_id: string | null;
  id: string;
  log: string;
  notes: string | null;
  opp_archetype: string | null;
  result: string | null;
  turn_order: string | null;
  user: string;
  format: string;
}

/** Normalized fields used by history views without the raw replay body. */
export type BattleLogListRecord = Omit<LogRow, 'log'>;

/** Longest note a battle log can have (logs.notes), in characters. */
export const LOG_NOTES_MAX = 500;
