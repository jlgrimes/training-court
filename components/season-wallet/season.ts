import type { GameId } from '@/lib/game-preferences';
import { getRecord, getRecordObj } from '../tournaments/utils/tournaments.utils';

export type SeasonEvent = {
  id: string;
  name: string;
  date_from: string;
  rounds: { result: string[] }[];
};

export type CardSettings = {
  artwork?: string;
  awards?: Record<string, { points?: number; cents?: number }>;
};

// The TCG dates are provisional. Pocket follows the player's calendar year.
export function seasonFor(game: GameId, today: string) {
  const year = today.slice(0, 4);
  const [start, end] = game === 'pokemon-tcg'
    ? ['2026-09-01', '2027-08-30']
    : [year + '-01-01', year + '-12-31'];
  return { start, end, through: today < end ? today : end };
}

export function summarize(events: SeasonEvent[], { awards }: CardSettings) {
  let points = 0;
  let cents = 0;
  const rounds = events.flatMap(event => {
    const award = awards?.[event.id];
    points += award?.points ?? 0;
    cents += award?.cents ?? 0;
    return event.rounds.filter(round => round.result?.length);
  });
  const { wins, losses, ties } = getRecordObj(rounds);
  const matches = wins + losses + ties;
  return {
    winRate: matches ? Math.round(wins * 100 / matches) + '%' : '—',
    points,
    prizes: (cents / 100).toLocaleString('en-US', {
      style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0,
    }),
    record: getRecord(rounds),
    tournaments: events.length,
  };
}
