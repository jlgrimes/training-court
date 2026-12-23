import type { GameId } from '@/lib/game-preferences';
import { getRecord, getRecordObj } from '../tournaments/utils/tournaments.utils';

export type SeasonEvent = {
  id: string;
  name: string;
  date_from: string;
  placement?: string | null;
  rounds: { result: string[] }[];
};

export const FIRST_SEASON = 2020;

export type Period = 'current' | number | { start: string; end: string };
export type Metric = 'cp' | 'finish' | 'record' | 'tournaments' | 'prizes' | 'winRate';

export type PeriodSettings = {
  period?: Period;
  lastSeason?: number | 'current';
  customDates?: { start: string; end: string };
};

export function switchPeriod(game: GameId, today: string, settings: PeriodSettings): PeriodSettings {
  const { period = 'current', lastSeason = 'current', customDates } = settings;
  if (typeof period === 'object') {
    const valid = period.start && period.end && period.start <= period.end;
    return { period: lastSeason, customDates: valid ? period : customDates };
  }
  const { start, end } = seasonFor(game, today, period);
  return { period: customDates ?? { start, end }, lastSeason: period };
}

export type CardSettings = PeriodSettings & {
  circuit?: 'tpci' | 'tpc';
  individual?: boolean;
  tieRule?: 'zero' | 'ignore' | 'third' | 'half';
  /** Legacy preference from the original TPCi switch. */
  useMatchPoints?: boolean;
  visible?: Partial<Record<Metric, boolean>>;
  artwork?: string;
  awards?: Record<string, { points?: number; cents?: number }>;
};

export function seasonYear(game: GameId, today: string) {
  return Number(today.slice(0, 4)) + Number(game === 'pokemon-tcg' && today.slice(5) >= '09-01');
}

// The TCG preset is provisional. Custom ranges include both endpoints.
export function seasonFor(game: GameId, today: string, period: Period = 'current') {
  const year = typeof period === 'number' ? period : seasonYear(game, today);
  const { start, end } = typeof period === 'object' ? period : game === 'pokemon-tcg'
    ? { start: (year - 1) + '-09-01', end: year + '-08-30' }
    : { start: year + '-01-01', end: year + '-12-31' };
  return { start, end, through: today < end ? today : end };
}

export function metricsFor(game: GameId, settings: CardSettings): Metric[] {
  const main = settings.circuit === 'tpc' ? 'finish' : 'cp';
  return game === 'pokemon-tcg'
    ? [main, 'record', 'tournaments', 'prizes', 'winRate']
    : ['winRate', 'record', 'tournaments', 'prizes'];
}

export function shown(game: GameId, settings: CardSettings, metric: Metric) {
  return settings.visible?.[metric] ?? (game === 'pokemon-pocket' || metric !== 'winRate');
}

export function bestFinish(events: SeasonEvent[]) {
  const ranks = ['champion', 'finalist', 't4', 't8', 't16', 't32', 't64', 't128', 't256', 't512', 't1024'];
  const placements = new Set(events.map(event => event.placement));
  return ranks.find(rank => placements.has(rank));
}

export function tieRuleFor(game: GameId, settings: CardSettings) {
  if (game !== 'pokemon-tcg' || settings.circuit === 'tpc') return 'zero';
  return settings.tieRule ?? (settings.useMatchPoints ? 'third' : 'zero');
}

export function summarize(events: SeasonEvent[], settings: CardSettings, locale = 'en-US', game: GameId = 'pokemon-tcg') {
  const { awards, individual } = settings;
  let points = 0;
  let cents = 0;
  const rounds = events.flatMap(event => {
    const award = awards?.[event.id];
    points += award?.points ?? 0;
    cents += award?.cents ?? 0;
    const played = event.rounds.filter(round => round.result?.length);
    return individual ? played.flatMap(round => round.result.map(value => ({ result: [value] }))) : played;
  });
  const { wins, losses, ties } = getRecordObj(rounds);
  const rule = tieRuleFor(game, settings);
  const matches = wins + losses + (rule === 'ignore' ? 0 : ties);
  const credit = wins + (rule === 'third' ? ties / 3 : rule === 'half' ? ties / 2 : 0);
  return {
    winRate: matches ? (credit / matches).toLocaleString(locale, { style: 'percent' }) : '—',
    points,
    prizes: (cents / 100).toLocaleString(locale, {
      style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0,
    }),
    record: getRecord(rounds),
    tournaments: events.length,
  };
}
