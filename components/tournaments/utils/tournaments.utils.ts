import { BattleLog } from "@/components/battle-logs/utils/battle-log.types";
import { Database } from "@/database.types";
import { format, parseISO } from "date-fns";
import { DateRange } from "react-day-picker";
import { collapseExactDuplicateRounds, RoundCopyFields } from "@/lib/tournament-round-duplicates";

import { getRecord } from "../../../packages/core/src/tournaments/record";

export { getRecordObj, getRecord, convertGameResultsToRoundResult } from "../../../packages/core/src/tournaments/record";

export const getRecordFromLogs = (logs: BattleLog[]) => getRecord(logs.map((log) => ({ result: [log.players[0].result] })));

export const displayTournamentDate = (from: string, to: string) => {
  return displayTournamentDateRange({
    from: parseISO(from),
    to: parseISO(to)
  })
}

export const displayTournamentDateRange = (range: DateRange) => {
  const fromDate = range.from;
  const toDate = range.to;

  if (!fromDate || !toDate) return '';

  if (format(fromDate, "LLLL d") === format(toDate, "LLLL d")) {
    return format(fromDate, "LLLL d, yyyy")
  }

  if (fromDate.getMonth() === toDate.getMonth()) {
    return `${format(fromDate, "LLLL d")}-${format(toDate, "d, yyyy")}`
  }
  
  return `${format(fromDate, "LLLL d")}-${format(toDate, "LLLL d, yyyy")}`;
}

/** One tournament's rounds, without exact copies of a round saved twice (they would count twice in the record). */
export const getTournamentRoundsFromUserRounds = <R extends RoundCopyFields>(allRounds: R[], tournament: { id: string }) => {
  return collapseExactDuplicateRounds(allRounds.filter((round) => round.tournament === tournament.id));
}

export function toUtcNoon(date: Date | null | undefined): Date | null {
  if (!date) return null;
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  return new Date(Date.UTC(y, m, d, 12, 0, 0, 0));
}
/**
 * A tournament is "over" once the local calendar day of its end date is finished.
 *
 * `date_to` is stored as noon UTC of the last day (e.g. `2026-12-06T12:00:00.000Z`) or as a plain
 * `YYYY-MM-DD`. Only the date part is meaningful, so we ignore the time/zone and treat the tournament as
 * over from the next local midnight. An unparseable date counts as over so a deck is never hidden forever.
 */
export const isTournamentOver = (dateTo: string | null | undefined, now: number | Date = Date.now()): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateTo ?? '');
  if (!match) return true;

  const [, year, month, day] = match;
  const endOfLastDay = new Date(Number(year), Number(month) - 1, Number(day) + 1);
  return new Date(now).getTime() >= endOfLastDay.getTime();
};

/**
 * The deck to show on a sprite. The owner always sees their own deck (the database already
 * returns it to them). Everyone else sees a question mark (null) until the tournament is over.
 */
export const getRevealedTournamentDeck = (
  tournament: { deck: string | null; date_to: string },
  now: number | Date = Date.now(),
  isOwner = false,
): string | null => (isOwner || isTournamentOver(tournament.date_to, now) ? tournament.deck : null);
