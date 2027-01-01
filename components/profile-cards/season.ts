import type { ArtworkCard } from '@/lib/language-preferences';
import type { GameId } from '@/lib/game-preferences';
import { convertGameResultsToRoundResult } from '../../packages/core/src/tournaments/record';

export type SeasonEvent = {
  id: string;
  name: string;
  date_from: string;
  championship_points?: number | null;
  money_earned: number | null;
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
  artworkCard?: ArtworkCard & { id: string; game?: GameId };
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

export type SeasonSummary = {
  tournaments: number;
  points: number;
  cents: number;
  groups: { result: string[]; n: number }[];
};

export function summarize(summary: SeasonSummary, settings: CardSettings, locale = 'en-US', game: GameId = 'pokemon-tcg') {
  const { points, cents, groups, tournaments } = summary;
  const counts = { W: 0, L: 0, T: 0 };
  for (const { result, n } of groups) {
    const outcomes = settings.individual ? result : [convertGameResultsToRoundResult(result)];
    for (const outcome of outcomes) {
      if (outcome === 'W' || outcome === 'L' || outcome === 'T') counts[outcome] += n;
    }
  }
  const { W: wins, L: losses, T: ties } = counts;
  const rule = tieRuleFor(game, settings);
  const matches = wins + losses + (rule === 'ignore' ? 0 : ties);
  const credit = wins + (rule === 'third' ? ties / 3 : rule === 'half' ? ties / 2 : 0);
  return {
    winRate: matches ? (credit / matches).toLocaleString(locale, { style: 'percent' }) : '—',
    points,
    prizes: (cents / 100).toLocaleString(locale, {
      style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0,
    }),
    record: ties ? [wins, losses, ties].join('-') : [wins, losses].join('-'),
    tournaments,
  };
}

export function artworkFor(game: GameId, settings: CardSettings) {
  // Before game-specific catalogs, every picker returned physical TCG scans.
  return (settings.artworkCard?.game ?? 'pokemon-tcg') === game ? settings.artwork : undefined;
}
