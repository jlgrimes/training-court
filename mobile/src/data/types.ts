import type { LogRow } from '@training-court/core';

export type { LogRow };

/** History rows skip the raw log body (same as the website's list views). */
export type LogListItem = Omit<LogRow, 'log'>;

export interface UserData {
  id: string;
  live_screen_name: string | null;
}

export interface Tournament {
  id: string;
  created_at: string;
  user: string;
  name: string;
  date_from: string;
  date_to: string;
  category: string | null;
  placement: string | null;
  format: string | null;
  notes: string | null;
  /** Read through get_tournament_decks / get_pocket_tournament_decks; deck columns are locked. */
  deck: string | null;
}

export interface Round {
  id: string;
  created_at: string;
  tournament: string;
  round_num: number;
  result: string[];
  deck: string | null;
  turn_orders: string[] | null;
  match_end_reason: string | null;
}

export interface TournamentWithRecord extends Tournament {
  record: string;
  roundCount: number;
}

export interface PocketGame {
  id: number;
  created_at: string;
  deck: string;
  opp_deck: string;
  result: string;
}

export interface ImportLogInput {
  log: string;
  playerName: string;
  archetype: string | null;
  oppArchetype: string | null;
  turnOrder: '1' | '2';
  result: 'W' | 'L';
  format: string | null;
}

export type Game = 'ptcg' | 'pocket';

export interface SaveTournamentInput {
  /** Omit to create. */
  id?: string;
  name: string;
  dateFrom: Date;
  dateTo: Date;
  category: string | null;
  placement: string | null;
  format: string | null;
  /** Only written when it changed (deck columns are write-only for clients; reads go through RPCs). */
  deck?: string | null;
}

export interface SaveRoundInput {
  /** Omit to create. */
  id?: string;
  /** Client-generated id for new rounds, so a retried insert can't double-save. */
  newId?: string;
  roundNum: number;
  result: string[];
  deck: string | null;
  turnOrders: string[];
  matchEndReason: string | null;
}

/** Another device saved this round number first (unique tournament+round_num). */
export class RoundConflictError extends Error {
  constructor(public alreadySavedByUs: boolean) {
    super('Round already saved');
  }
}

/**
 * Everything the screens read or write. Screens never talk to Supabase directly, so the
 * same screens can run against the demo source (dev previews, screenshots) or, later,
 * a desktop shell.
 */
export interface DataSource {
  listLogs(userId: string): Promise<LogListItem[]>;
  getLog(id: string): Promise<LogRow | null>;
  getUserData(userId: string): Promise<UserData | null>;
  importLog(userId: string, input: ImportLogInput): Promise<{ id: string; usernameSaved: boolean }>;
  listTournaments(userId: string, game: Game): Promise<TournamentWithRecord[]>;
  getTournament(id: string, game: Game): Promise<{ tournament: Tournament; rounds: Round[] } | null>;
  listPocketGames(userId: string): Promise<PocketGame[]>;
  saveTournament(userId: string, game: Game, input: SaveTournamentInput): Promise<{ id: string }>;
  saveRound(userId: string, game: Game, tournamentId: string, input: SaveRoundInput): Promise<void>;
}
