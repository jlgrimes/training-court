import type { GameId } from '@/lib/game-preferences';
import { getRecord, getRecordObj } from '../tournaments/utils/tournaments.utils';

export type SeasonEvent = {
  id: string;
  name: string;
  date_from: string;
  rounds: { result: string[] }[];
};

export const FIRST_SEASON = 2020;

export type Period = 'current' | number | { start: string; end: string };
export type Metric = 'cp' | 'record' | 'tournaments' | 'prizes' | 'winRate';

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
  individual?: boolean;
  source?: 'tournaments' | 'logs' | 'both';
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

export function metricsFor(game: GameId): Metric[] {
  return game === 'pokemon-tcg'
    ? ['cp', 'record', 'tournaments', 'prizes', 'winRate']
    : ['winRate', 'record', 'tournaments', 'prizes'];
}

export function shown(game: GameId, settings: CardSettings, metric: Metric) {
  return settings.visible?.[metric] ?? (game === 'pokemon-pocket' || metric !== 'winRate');
}

export function tieRuleFor(game: GameId, settings: CardSettings) {
  if (game !== 'pokemon-tcg') return 'zero';
  return settings.tieRule ?? (settings.useMatchPoints ? 'third' : 'zero');
}

export type SeasonLog = { result: string };

type Result = { result: string[] };

function rate(rounds: Result[], rule: ReturnType<typeof tieRuleFor>) {
  const { wins, losses, ties } = getRecordObj(rounds);
  const matches = wins + losses + (rule === 'ignore' ? 0 : ties);
  const credit = wins + (rule === 'third' ? ties / 3 : rule === 'half' ? ties / 2 : 0);
  return matches ? credit / matches : null;
}

export function summarize(events: SeasonEvent[], settings: CardSettings, locale = 'en-US', game: GameId = 'pokemon-tcg', logs: SeasonLog[] = []) {
  const { awards, individual } = settings;
  const source = game === 'pokemon-tcg' ? settings.source ?? 'tournaments' : 'tournaments';
  let points = 0;
  let cents = 0;
  const rounds: Result[] = source === 'tournaments' ? [] : logs.map(log => ({ result: [log.result] }));
  for (const event of events) {
    const award = awards?.[event.id];
    points += award?.points ?? 0;
    cents += award?.cents ?? 0;
    if (source === 'logs') continue;
    for (const round of event.rounds) {
      if (!round.result?.length) continue;
      if (individual) {
        for (const result of round.result) {
          if (['W', 'L', 'T'].includes(result)) rounds.push({ result: [result] });
        }
      } else rounds.push(round);
    }
  }
  const rule = tieRuleFor(game, settings);
  const overall = rate(rounds, rule);
  const percent = (value: number | null) => value == null ? '—' : value.toLocaleString(locale, { style: 'percent' });
  return {
    winRate: percent(overall),
    points,
    prizes: (cents / 100).toLocaleString(locale, {
      style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0,
    }),
    record: getRecord(rounds),
    tournaments: events.length,
  };
}
