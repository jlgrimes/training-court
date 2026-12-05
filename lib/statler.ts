import { imgSrcToPkmnName } from '@/components/archetype/sprites/sprites.utils';

export const STATLER_API_BASE = 'https://statler.gg/api/v1/lists';

/** Public statler.gg page for a list code. */
export const statlerListUrl = (code: string) => `https://statler.gg/lists/${encodeURIComponent(code)}`;

export type StatlerErrorKind = 'invalid_input' | 'not_found' | 'network' | 'invalid_response';

export class StatlerError extends Error {
  kind: StatlerErrorKind;

  constructor(kind: StatlerErrorKind, message?: string) {
    super(message ?? kind);
    this.name = 'StatlerError';
    this.kind = kind;
  }
}

export interface StatlerArchetype {
  name: string;
  slug: string;
  icons: string[];
}

export interface StatlerListResult {
  /** Code as returned by the API (falls back to the code we asked for). */
  code: string;
  archetypeName: string;
  /** Comma-separated sprite names (max 2), in the format stored in tournaments.deck. */
  deck: string;
}

const CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SPRITE_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STATLER_HOSTS = ['statler.gg', 'www.statler.gg'];

/**
 * Accepts a bare Statler code ("pult-5vq") or a statler.gg link
 * ("https://statler.gg/lists/pult-5vq", "statler.gg/lists/pult-5vq?x=1", or the
 * URL-encoded form of either) and returns the normalized (lowercase) code, or null.
 */
export const parseStatlerCode = (input: string | null | undefined): string | null => {
  if (!input) return null;
  let value = input.trim();
  if (!value) return null;

  // URL-encoded links (https%3A%2F%2Fstatler.gg%2Flists%2Fpult-5vq)
  if (/%[0-9a-f]{2}/i.test(value)) {
    try {
      value = decodeURIComponent(value).trim();
    } catch {
      return null;
    }
  }

  if (CODE_PATTERN.test(value.toLowerCase())) return value.toLowerCase();

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }

  if (!STATLER_HOSTS.includes(url.hostname.toLowerCase())) return null;

  const segments = url.pathname.split('/').filter(Boolean);
  const listsIdx = segments.findIndex((segment) => segment.toLowerCase() === 'lists');
  const candidate = listsIdx >= 0 ? segments[listsIdx + 1] : undefined;
  if (!candidate) return null;

  const code = candidate.toLowerCase();
  return CODE_PATTERN.test(code) ? code : null;
};

/**
 * Maps Statler archetype icon URLs (absolute sprite URLs such as
 * https://r2.limitlesstcg.net/pokemon/gen9/dragapult.png) to the sprite names
 * stored in tournaments.deck: filename without extension, lowercase. Skips anything
 * that doesn't look like a sprite filename, drops duplicates and keeps at most 2.
 */
export const iconsToSpriteNames = (icons: unknown): string[] => {
  if (!Array.isArray(icons)) return [];

  const names: string[] = [];
  for (const icon of icons) {
    if (typeof icon !== 'string') continue;
    const path = icon.trim().split(/[?#]/)[0];
    let name = imgSrcToPkmnName(path).toLowerCase();
    try {
      name = decodeURIComponent(name);
    } catch {
      continue;
    }
    name = name.replace(/\.(png|webp|jpe?g|gif)$/, '');
    if (!SPRITE_NAME_PATTERN.test(name) || names.includes(name)) continue;
    names.push(name);
  }

  return names.slice(0, 2);
};

/** Last-resort mapping when the API sends no usable icons: slug minus the card-suffix ("dragapult-ex" -> "dragapult"). */
const slugToSpriteNames = (slug: unknown): string[] => {
  if (typeof slug !== 'string') return [];
  const name = slug.trim().toLowerCase().replace(/-ex$/, '');
  return SPRITE_NAME_PATTERN.test(name) ? [name] : [];
};

/**
 * Looks a list up in the Statler API. Resolves only for a valid list with a usable
 * archetype; otherwise throws a StatlerError so callers never store an unvalidated code.
 */
export const fetchStatlerList = async (
  input: string,
  fetchImpl: typeof fetch = fetch,
): Promise<StatlerListResult> => {
  const code = parseStatlerCode(input);
  if (!code) throw new StatlerError('invalid_input');

  let response: Response;
  try {
    response = await fetchImpl(`${STATLER_API_BASE}/${encodeURIComponent(code)}`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new StatlerError('network');
  }

  if (response.status === 404 || response.status === 400) throw new StatlerError('not_found');
  if (!response.ok) throw new StatlerError('network', `Statler responded with ${response.status}`);

  let body: any;
  try {
    body = await response.json();
  } catch {
    throw new StatlerError('invalid_response');
  }

  if (!body || typeof body !== 'object' || body.error) throw new StatlerError('not_found');

  const archetype = body.archetype as Partial<StatlerArchetype> | undefined;
  let sprites = iconsToSpriteNames(archetype?.icons);
  if (sprites.length === 0) sprites = slugToSpriteNames(archetype?.slug);
  if (sprites.length === 0) throw new StatlerError('invalid_response');

  return {
    code: typeof body.code === 'string' && parseStatlerCode(body.code) ? parseStatlerCode(body.code)! : code,
    archetypeName: typeof archetype?.name === 'string' ? archetype.name : sprites.join(', '),
    deck: sprites.join(','),
  };
};

// ---------------------------------------------------------------------------
// Tournament suggestions (https://statler.gg/api/v1/tournaments)
// ---------------------------------------------------------------------------

export const STATLER_TOURNAMENTS_API_BASE = 'https://statler.gg/api/v1/tournaments';

/** Days before / after today (user's local date) for which events are suggested. */
export const STATLER_SUGGESTION_WINDOW_DAYS = 3;
/** Never show more than this many suggestion cards. */
export const STATLER_MAX_SUGGESTIONS = 5;

export type StatlerTournamentStatus = 'upcoming' | 'ongoing' | 'completed';
export type StatlerTournamentCategory = 'regional' | 'international' | 'special' | 'worlds' | 'other';

export interface StatlerTournament {
  /** 10000000 + Limitless event id. */
  id: number;
  name: string;
  /** Event-local calendar dates, YYYY-MM-DD. */
  dateFrom: string;
  dateTo: string;
  status: StatlerTournamentStatus;
  city: string | null;
  country: string | null;
  category: StatlerTournamentCategory;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TOURNAMENT_STATUSES: StatlerTournamentStatus[] = ['upcoming', 'ongoing', 'completed'];
const TOURNAMENT_CATEGORIES: StatlerTournamentCategory[] = ['regional', 'international', 'special', 'worlds', 'other'];

const isValidIsoDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const nullableString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

/**
 * Validates one tournament from the API. Returns null for anything unusable
 * (bad id/name/dates, non-TCG game), so one bad entry never hides the others.
 * Unknown categories/statuses are tolerated since the API may grow: an unknown
 * category becomes 'other', an unknown status is dropped.
 */
export const parseStatlerTournament = (raw: unknown): StatlerTournament | null => {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;

  const id = typeof t.id === 'string' && /^\d+$/.test(t.id) ? Number(t.id) : t.id;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return null;
  if (typeof t.name !== 'string' || !t.name.trim()) return null;
  if (!isValidIsoDate(t.date_from) || !isValidIsoDate(t.date_to) || t.date_to < t.date_from) return null;
  if (t.game !== undefined && t.game !== 'tcg') return null;
  if (!TOURNAMENT_STATUSES.includes(t.status as StatlerTournamentStatus)) return null;

  return {
    id,
    name: t.name.trim(),
    dateFrom: t.date_from,
    dateTo: t.date_to,
    status: t.status as StatlerTournamentStatus,
    city: nullableString(t.city),
    country: nullableString(t.country),
    category: TOURNAMENT_CATEGORIES.includes(t.category as StatlerTournamentCategory)
      ? (t.category as StatlerTournamentCategory)
      : 'other',
  };
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD using the *local* calendar date of `date`. */
export const toLocalIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

/**
 * The suggestion window around `now`: [today - 3, today + 3] as YYYY-MM-DD, based on the
 * user's local calendar date (calendar-day arithmetic, so DST changes can't shift it).
 */
export const getStatlerSuggestionWindow = (
  now: Date = new Date(),
  days: number = STATLER_SUGGESTION_WINDOW_DAYS,
): { from: string; to: string } => {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const shift = (offset: number) =>
    toLocalIsoDate(new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset));
  return { from: shift(-days), to: shift(days) };
};

/**
 * Fetches TCG events between `from` and `to` (YYYY-MM-DD, inclusive) from Statler,
 * including completed ones. Never throws: any failure (bad input, network, non-200,
 * malformed body) yields an empty list, so the page just shows no suggestions.
 * Only events overlapping [from, to] are kept, sorted by start date.
 */
export const fetchStatlerTournaments = async (
  from: string,
  to: string,
  fetchImpl: typeof fetch = fetch,
): Promise<StatlerTournament[]> => {
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || to < from) return [];

  try {
    const response = await fetchImpl(
      `${STATLER_TOURNAMENTS_API_BASE}?status=upcoming,ongoing,completed&from=${from}&to=${to}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!response.ok) return [];

    const body: any = await response.json();
    if (!body || !Array.isArray(body.tournaments)) return [];

    const seen = new Set<number>();
    const events: StatlerTournament[] = [];
    for (const raw of body.tournaments) {
      const event = parseStatlerTournament(raw);
      if (!event || seen.has(event.id)) continue;
      if (event.dateTo < from || event.dateFrom > to) continue;
      seen.add(event.id);
      events.push(event);
    }

    return events.sort((a, b) => a.dateFrom.localeCompare(b.dateFrom) || a.id - b.id);
  } catch {
    return [];
  }
};

/** Drops events the user already has a tournament for, and caps the list. */
export const filterNewStatlerTournaments = (
  events: StatlerTournament[],
  existingIds: ReadonlyArray<number | string | null | undefined>,
  max: number = STATLER_MAX_SUGGESTIONS,
): StatlerTournament[] => {
  const existing = new Set<number>();
  for (const id of existingIds) {
    if (id === null || id === undefined) continue;
    const n = Number(id);
    if (Number.isFinite(n)) existing.add(n);
  }
  return events.filter((event) => !existing.has(event.id)).slice(0, max);
};

/** Statler category -> the app's tournament category, or null when none fits. */
export const mapStatlerCategory = (category: StatlerTournamentCategory): string | null => {
  switch (category) {
    case 'regional':
      return 'regional';
    case 'international':
      return 'international';
    case 'worlds':
      return 'world';
    default:
      return null;
  }
};

/**
 * Row inserted into `tournaments` for "Add" on a suggestion. Mirrors what the New
 * Tournament dialog inserts: dates stored as UTC noon of the calendar date, and
 * placement/format left null (the dialog has no default for them either).
 */
export const buildStatlerTournamentInsert = (event: StatlerTournament, userId: string) => ({
  name: event.name,
  date_from: `${event.dateFrom}T12:00:00.000Z`,
  date_to: `${event.dateTo}T12:00:00.000Z`,
  user: userId,
  category: mapStatlerCategory(event.category),
  placement: null,
  format: null,
  decklist_id: null,
  statler_tournament_id: event.id,
});
