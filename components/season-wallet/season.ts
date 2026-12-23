import type { GameId } from '@/lib/game-preferences';
import { getRecord, getRecordObj } from '../tournaments/utils/tournaments.utils';

export type SeasonEvent = {
  id: string;
  name: string;
  date_from: string;
  rounds: { result: string[]; round_num?: number }[];
};

export const FIRST_SEASON = 2020;

export type Period = 'current' | number | { start: string; end: string };
export type Metric = 'cp' | 'record' | 'tournaments' | 'prizes' | 'winRate' | 'lastTen';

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
  lastTen?: boolean;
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
    ? ['cp', 'record', 'tournaments', 'prizes', 'winRate', 'lastTen']
    : ['winRate', 'record', 'tournaments', 'prizes', 'lastTen'];
}

export function shown(game: GameId, settings: CardSettings, metric: Metric) {
  if (metric === 'lastTen') return settings.visible?.lastTen ?? !!settings.lastTen;
  return settings.visible?.[metric] ?? (game === 'pokemon-pocket' || metric !== 'winRate');
}

export function tieRuleFor(game: GameId, settings: CardSettings) {
  if (game !== 'pokemon-tcg') return 'zero';
  return settings.tieRule ?? (settings.useMatchPoints ? 'third' : 'zero');
}

export type SeasonLog = { result: string; created_at: string };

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
  const lastTen = shown(game, settings, 'lastTen');
  let points = 0;
  let cents = 0;
  // Merge the two newest-first streams using tournament start and log timestamps.
  // Preserve round order within each tournament, including individual games.
  const rounds: Result[] = [];
  let cursor = 0;
  function addLogsSince(time: number) {
    while (cursor < logs.length && Date.parse(logs[cursor].created_at) >= time) {
      rounds.push({ result: [logs[cursor++].result] });
    }
  }
  for (const event of events) {
    const award = awards?.[event.id];
    points += award?.points ?? 0;
    cents += award?.cents ?? 0;
    if (source === 'logs') continue;
    if (source === 'both') addLogsSince(Date.parse(event.date_from));
    const played = event.rounds.filter(round => round.result?.length)
      .sort((a, b) => (b.round_num ?? 0) - (a.round_num ?? 0));
    for (const round of played) {
      if (individual) {
        for (const result of [...round.result].reverse()) {
          if (['W', 'L', 'T'].includes(result)) rounds.push({ result: [result] });
        }
      } else rounds.push(round);
    }
  }
  if (source !== 'tournaments') addLogsSince(-Infinity);
  const rule = tieRuleFor(game, settings);
  const overall = rate(rounds, rule);
  const recent = lastTen && rounds.length >= 10 ? rate(rounds.slice(0, 10), rule) : null;
  const percent = (value: number | null) => value == null ? '—' : value.toLocaleString(locale, { style: 'percent' });
  return {
    winRate: percent(overall),
    trend: !lastTen ? undefined : recent == null || overall == null ? 'pending'
      : Math.abs(recent - overall) < 1e-10 ? 'flat' : recent > overall ? 'up' : 'down',
    points,
    prizes: (cents / 100).toLocaleString(locale, {
      style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0,
    }),
    record: getRecord(rounds),
    tournaments: events.length,
  };
}
