import { loadCatalog } from './openrift.server';
import { matchScans } from './riftbound-scans';

const gallery = 'https://content.publishing.riotgames.com/publishing-content/v2.0/public/channel/riftbound_website/list/riftbound_gallery_cards?locale=en_US&from=0&limit=2000';

export async function tournamentCatalog() {
  const [source, response] = await Promise.all([
    loadCatalog(),
    fetch(gallery, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { Accept: 'application/json', 'User-Agent': 'TrainingCourt/1.0 (+https://trainingcourt.app)' },
    }),
  ]);
  if (!response.ok) throw Error('gallery_unavailable');
  const { data } = await response.json();
  if (!Array.isArray(data)) throw Error('invalid_gallery');
  const cards = matchScans(source.catalog.summary.choices, data);
  if (!cards.some(c => c.type === 'legend') || !cards.some(c => c.type === 'battlefield') ||
      new Set(cards.map(c => c.code)).size !== cards.length) {
    throw Error('incomplete_gallery');
  }
  return cards;
}
