import { Language } from "../i18n/battle-log";

export type RoundResult = 'W' | 'L' | 'T';
export type TurnOrder = 'first' | 'second';

export const AvailableTurnOrders: TurnOrder[] = ['first', 'second'];

export interface BattleLogPlayer {
  name: string;
  deck: string | undefined;
  oppDeck: string | undefined;
  /** null when the log was saved without a result (most logs from before November 2024). */
  result: RoundResult | null;
}

export interface BattleLogTurn {
  turnTitle: string;
  body: string;
  player: string;
  prizesAfterTurn: Record<string, number>;
  actions: BattleLogAction[];
  /** Game within the log: absent for the main game, 1 for the Sudden Death game Live appends after it, 2 for the next. */
  game?: number;
}

export interface BattleLogAction {
  // Title of the action
  title: string;
  // Details of an action (cards drawn, discarded, etc)
  details: string[];
}

export interface BattleLog {
  /** Original import, retained for replay provenance. Optional for older records. */
  sourceText?: string;
  language: Language;
  id: string;
  decklist_id?: string | null;
  format?: string | null;
  players: BattleLogPlayer[];
  // When the battle took place
  date: string;
  // The winner of the match
  winner: string;
  /** Normalized database value used by lightweight history rows. */
  turnOrder?: string | null;
  // log separated by turn
  sections: BattleLogTurn[];
}

export type BattleLogSortBy = 'All' | 'Day' | 'Deck';
