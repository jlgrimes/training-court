// Static destination only. Never forward the credential to a redirect or an asset URL.
const endpoint = 'https://americas.api.riotgames.com/riftbound/content/v1/contents?locale=en';

type RecordValue = Record<string, unknown>;

function isObject(value: unknown): value is RecordValue {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function shape(value: unknown, depth = 0): unknown {
  if (depth > 4) return typeof value;
  if (Array.isArray(value)) return value.length ? [shape(value[0], depth + 1)] : [];
  if (!isObject(value)) return value === null ? 'null' : typeof value;
  return Object.fromEntries(Object.entries(value).slice(0, 50).map(([k, v]) => [k, shape(v, depth + 1)]));
}

// Inspect the official payload before importing. Return counts and field types, never
// raw Riot responses, headers, signed URLs or error messages.
export function inspectCatalog(value: unknown) {
  const payload = isObject(value) ? value : {};
  const sets = Array.isArray(payload.sets) ? payload.sets : [];
  const cards = Array.isArray(payload.cards) ? payload.cards
    : sets.flatMap(set => isObject(set) && Array.isArray(set.cards) ? set.cards : []);
  const valid = cards.filter(isObject);
  const types = valid.map(c => typeof c.type === 'string' ? c.type.toLowerCase() : '');
  return {
    sets: sets.length,
    cards: valid.length,
    legends: types.filter(type => type === 'legend').length,
    battlefields: types.filter(type => type === 'battlefield').length,
    withArt: valid.filter(c => isObject(c.art)).length,
    withMedia: valid.filter(c => Array.isArray(c.media) && c.media.length > 0).length,
    schema: shape(payload),
  };
}

export async function previewRiotCatalog(key: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(endpoint, {
      headers: { 'X-Riot-Token': key, Accept: 'application/json' },
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) return { status: response.status, catalog: null };
    return { status: response.status, catalog: inspectCatalog(await response.json()) };
  } finally {
    clearTimeout(timeout);
  }
}
