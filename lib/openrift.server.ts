import { createHash } from 'node:crypto';
import { normalizeCatalog, type Catalog } from './riftbound-catalog';

const endpoint = 'https://openrift.app/api/v1/catalog';
const ttl = 60 * 60 * 1000;
type Snapshot = { catalog: Catalog; version: string; etag: string | null; checked: number };

// Keep the large response out of the Next data cache and the browser.
// Concurrent requests in a warm instance share one download.
export function createCatalogLoader() {
  let cached: Snapshot | undefined;
  let pending: Promise<Snapshot> | undefined;

  async function refresh(): Promise<Snapshot> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetch(endpoint, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'TrainingCourt/1.0 (+https://trainingcourt.app)',
          ...(cached?.etag ? { 'If-None-Match': cached.etag } : {}),
        },
        cache: 'no-store', redirect: 'error', signal: controller.signal,
      });
      if (response.status === 304 && cached) return { ...cached, checked: Date.now() };
      if (!response.ok) throw Error('openrift_unavailable');
      const raw = await response.text();
      const version = createHash('sha256').update(raw).digest('hex');
      const catalog = normalizeCatalog(JSON.parse(raw));
      return { catalog, version, etag: response.headers.get('etag'), checked: Date.now() };
    } finally {
      clearTimeout(timer);
    }
  }

  return async () => {
    if (cached && Date.now() - cached.checked < ttl) return cached;
    if (!pending) pending = refresh().then(result => (cached = result)).finally(() => { pending = undefined; });
    return pending;
  };
}

export const loadCatalog = createCatalogLoader();
