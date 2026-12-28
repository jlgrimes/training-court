import type { LogRow, MatchupAggregateRow, WrappedLog, WrappedRound, WrappedTournament } from '@training-court/core';
import { t } from '@/i18n';

export type { LogRow, MatchupAggregateRow };

/** History rows skip the raw log body (same as the website's list views). */
export type LogListItem = Omit<LogRow, 'log'>;

export interface UserData {
  id: string;
  live_screen_name: string | null;
  /** Trainer avatar file name (website: public/assets/trainers/<file>), null until picked. */
  avatar?: string | null;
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


export interface ImportLogInput {
  log: string;
  playerName: string;
  locked?: boolean;
  archetype: string | null;
  oppArchetype: string | null;
  turnOrder: '1' | '2';
  result: 'W' | 'L';
  format: string | null;
}

/** The mobile app is Pokémon TCG only (Pocket lives on the website). */
export type Game = 'ptcg';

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
    super(t('mobile.round.alreadySaved', 'Round already saved'));
  }
}

/** One page of battle log history, newest first. 'next' is the cursor for the following page (null at the end). */
export interface LogPage {
  logs: LogListItem[];
  next: string | null;
}

export interface YearHistory {
  logs: WrappedLog[];
  tournaments: WrappedTournament[];
  rounds: WrappedRound[];
}

/**
 * Everything the screens read or write. Screens never talk to Supabase directly, so the
 * same screens can run against the demo source (dev previews, screenshots) or, later,
 * a desktop shell.
 */
export interface DataSource {
  listLogs(userId: string): Promise<LogListItem[]>;
  /**
   * Android paging: up to LOG_PAGE_SIZE logs older than 'before' (an ISO time, null for the newest),
   * plus the rest of the oldest day on the page, so per-day groups and their counts are always complete.
   */
  listLogsPage(userId: string, before: string | null): Promise<LogPage>;
  getLog(id: string): Promise<LogRow | null>;
  getUserData(userId: string): Promise<UserData | null>;
  /** `avatar` is a file name from TRAINER_AVATARS. */
  saveAvatar(userId: string, avatar: string): Promise<void>;
  /** The player's own name. Private: only they can read it ("user data" is readable by everyone). */
  getName(userId: string): Promise<string | null>;
  /** An empty name removes it. */
  saveName(userId: string, name: string): Promise<void>;
  importLog(userId: string, input: ImportLogInput): Promise<{ id: string; usernameSaved: boolean }>;
  listTournaments(userId: string, game: Game): Promise<TournamentWithRecord[]>;
  getTournament(id: string, game: Game): Promise<{ tournament: Tournament; rounds: Round[] } | null>;
  saveTournament(userId: string, game: Game, input: SaveTournamentInput): Promise<{ id: string }>;
  saveRound(userId: string, game: Game, tournamentId: string, input: SaveRoundInput): Promise<void>;
  /** Same update as the website's BattleLogEditButton (archetype + opp_archetype). */
  updateLogDecks(id: string, archetype: string | null, oppArchetype: string | null): Promise<void>;
  deleteLog(id: string): Promise<void>;
  /** Rounds first, then the tournament (website TournamentDeleteDialog). */
  deleteTournament(id: string, game: Game): Promise<void>;
  deleteRound(tournamentId: string, roundId: string, game: Game): Promise<void>;
  /** Same update as the website's Notes dialog (logs.notes, up to 500 characters). */
  updateLogNotes(id: string, notes: string): Promise<void>;
  /** Same update as the website's TournamentNotesDialog (tournaments.notes). */
  updateTournamentNotes(id: string, game: Game, notes: string): Promise<void>;
  /** Stats tab: the website's get_authenticated_user_matchup_aggregates_v1 RPC (/ptcg/stats). */
  getMatchups(userId: string): Promise<MatchupAggregateRow[]>;
  /** TC Wrapped: every log, tournament and round of one year (no 500-log cap, unlike listLogs). */
  getYear(userId: string, year: number): Promise<YearHistory>;
  /** Calls the website's /api/account/delete with this session. */
  deleteAccount(): Promise<void>;
}
