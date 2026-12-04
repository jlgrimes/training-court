import { imgSrcToPkmnName } from '@/components/archetype/sprites/sprites.utils';

export const STATLER_API_BASE = 'https://statler.gg/api/v1/lists';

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
