import { decodeIndex, findCards, identifyCard, type CardArea } from '@/lib/ptcg/deck-photo';
import type { DeckbuilderCatalogCard } from '@/lib/server/ptcg-card-catalog';

export type PhotoRow = {
  preview?: string;
  qty: number | null;
  card: DeckbuilderCatalogCard | null;
  needsReview: boolean;
};

let references: ReturnType<typeof decodeIndex> | undefined;

function thumbnail(photo: HTMLCanvasElement, area: CardArea) {
  const xs = area.map(point => point.x);
  const ys = area.map(point => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const width = Math.max(...xs) - x;
  const height = Math.max(...ys) - y;
  const crop = document.createElement('canvas');
  crop.width = 80;
  crop.height = Math.round(80 * height / width);
  crop.getContext('2d')!.drawImage(photo, x, y, width, height, 0, 0, crop.width, crop.height);
  return crop.toDataURL('image/jpeg');
}

export async function scanDeckPhoto(photo: HTMLCanvasElement, signal: AbortSignal): Promise<PhotoRow[]> {
  const pixels = photo.getContext('2d')!.getImageData(0, 0, photo.width, photo.height);
  const areas = findCards(pixels);
  if (!areas.length || areas.length > 60) return [];
  if (!references) {
    const response = await fetch('/deck-art.json', { signal });
    if (!response.ok) throw new Error('Missing artwork index');
    references = decodeIndex(await response.json());
  }

  const groups = new Map<string, { id: string | null; preview: string; qty: number; needsReview: boolean }>();
  for (let i = 0; i < areas.length; i++) {
    const area = areas[i];
    if (i % 4 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    signal.throwIfAborted();
    const match = identifyCard(pixels, area, references);
    // Keep uncertain results separate so a bad match cannot hide a different card.
    const key = match.id && !match.needsReview ? match.id : '#' + i;
    const existing = groups.get(key);
    if (existing) existing.qty++;
    else groups.set(key, { ...match, preview: thumbnail(photo, area), qty: 1 });
  }

  const params = new URLSearchParams();
  groups.forEach(({ id }) => { if (id) params.append('id', id); });
  const catalog = new Map<string, DeckbuilderCatalogCard>();
  if (params.has('id')) {
    const response = await fetch('/api/ptcg/cards/photo?' + params, { signal });
    if (!response.ok) throw new Error('Catalog unavailable');
    const { cards }: { cards: DeckbuilderCatalogCard[] } = await response.json();
    cards.forEach(card => catalog.set(card.id, card));
  }
  return Array.from(groups.values(), ({ id, preview, qty, needsReview }) => {
    const card = id ? catalog.get(id) ?? null : null;
    return { preview, qty, card, needsReview: needsReview || !card };
  });
}
