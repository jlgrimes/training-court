import { normalizeCardNameForLookup } from '@/lib/ptcg/card-name';

// flibustier/pokemon-tcg-pocket-database (MIT). See docs/POCKET_CATALOG.md.
const source = 'https://raw.githubusercontent.com/flibustier/pokemon-tcg-pocket-database/main/dist/';
const languages = new Set(['fr', 'es', 'it', 'de', 'pt', 'ko', 'ja', 'zh']);
type Printing = { set: string; number: number; name: string };
type Expansion = { code: string; releaseDate: string };

async function catalog<T>(file: string): Promise<T> {
  const result = await fetch(source + file, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(8000) });
  if (!result.ok) throw new Error('Pocket catalog unavailable');
  return result.json();
}

function cardId(card: Printing) {
  return card.set + '-' + card.number;
}

function scan(card: Printing, name: string) {
  const set = card.set.replace(/^PROMO-/, 'P').toLowerCase();
  const number = String(card.number).padStart(3, '0');
  return {
    id: cardId(card),
    name,
    metadata: { setCode: card.set, number },
    imageUrl: `https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/images/webp/cards/${set}/${number}.webp`,
  };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = normalizeCardNameForLookup(params.get('query') ?? '');
  const offset = Math.max(0, Math.floor(Number(params.get('offset')) || 0));
  const limit = Math.max(1, Math.min(60, Math.floor(Number(params.get('limit')) || 30)));
  const locale = params.get('lang') ?? 'en';
  const lang = locale === 'zh-Hant' ? 'zh' : locale;
  try {
    const [cards, sets, translated] = await Promise.all([
      catalog<Printing[]>('cards.min.json'),
      catalog<Record<string, Expansion[]>>('sets.json'),
      languages.has(lang)
        ? catalog<Printing[]>(`cards.${lang}.min.json`).catch(() => [])
        : [],
    ]);
    const dates = new Map(Object.values(sets).flat().map(set => [set.code, set.releaseDate]));
    const names = new Map(translated.map(card => [cardId(card), card.name]));
    const matches = cards.filter(card => !query ||
      normalizeCardNameForLookup(card.name).includes(query) ||
      normalizeCardNameForLookup(names.get(cardId(card)) ?? '').includes(query) ||
      cardId(card).toLowerCase().includes(query));
    matches.sort((a, b) => (dates.get(b.set) ?? '').localeCompare(dates.get(a.set) ?? '') ||
      a.set.localeCompare(b.set) || a.number - b.number);
    return Response.json({
      cards: matches.slice(offset, offset + limit).map(card => scan(card, names.get(cardId(card)) || card.name)),
      totalMatched: matches.length,
    });
  } catch {
    return Response.json({ message: 'Pocket catalog unavailable' }, { status: 503 });
  }
}
