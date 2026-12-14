import { normalizeCardNameForLookup } from '@/lib/ptcg/card-name';
import type { DeckbuilderCatalogCard } from '@/lib/server/ptcg-card-catalog';

export type PhotoRow = {
  source: string;
  englishName: string;
  qty: number | null;
  card: DeckbuilderCatalogCard | null;
  needsReview: boolean;
};

const nameKey = (name: string) => normalizeCardNameForLookup(name.normalize('NFKC'))
  .replace(/\s*-\s*(gx|ex|v|vmax|vstar)\b/g, ' $1');
const numberKey = (number: string) => number.normalize('NFKC').split('/')[0].trim()
  .toLowerCase().replace(/^0+(?=\d)/, '');

function field(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 100) : '';
}

export function matchPhotoRows(input: unknown, catalog: DeckbuilderCatalogCard[]): PhotoRow[] {
  if (!Array.isArray(input) || input.length > 60) throw new Error('Invalid scan');

  const byName = new Map<string, DeckbuilderCatalogCard[]>();
  for (const card of catalog) {
    const key = nameKey(card.name);
    const group = byName.get(key) ?? [];
    group.push(card);
    byName.set(key, group);
  }

  return input.map(item => {
    if (!item || typeof item !== 'object') throw new Error('Invalid card');
    const printed = field(item.printedName);
    const englishName = field(item.englishName);
    const code = field(item.setCode).normalize('NFKC').toLowerCase();
    const number = numberKey(field(item.number));
    const qty = Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 60 ? Number(item.qty) : null;

    // Prefer an actual catalog name over a translation. A foreign set and
    // collector number alone can point at an unrelated English printing.
    const candidates = byName.get(nameKey(printed)) ?? byName.get(nameKey(englishName)) ?? [];
    const exact = candidates.filter(({ metadata, localId }) =>
      code && number && (metadata.setCode ?? metadata.setId)?.toLowerCase() === code &&
      numberKey(metadata.number || localId) === number
    );
    const card = exact.length === 1 ? exact[0] : candidates[0] ?? null;
    return {
      source: [printed, field(item.setCode), field(item.number)].filter(Boolean).join(' '),
      englishName,
      qty,
      card,
      needsReview: item.uncertain !== false || exact.length !== 1 ||
        !printed || nameKey(printed) !== nameKey(card?.name ?? ''),
    };
  });
}
