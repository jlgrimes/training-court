import { replayCatalogSetIds } from '@/lib/ptcg/replay-card-lookup';
import {
  getAllDeckbuilderCards,
  getDeckbuilderCardsBySet,
  type DeckbuilderCatalogCard,
} from '@/lib/server/ptcg-card-catalog';
import { normalizeCardNameForLookup } from '@/lib/ptcg/card-name';

import { supplementalReplayCards } from '@/lib/server/replay-card-images';

const DEFAULT_LIMIT = 400;
const MAX_LIMIT = 1200;
type CardSort = 'recent' | 'name-asc' | 'name-desc';

const asTimestamp = (value?: string): number => {
  if (!value) {
    return 0;
  }
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
};

const compareBySort = (sort: CardSort) => {
  return (left: DeckbuilderCatalogCard, right: DeckbuilderCatalogCard) => {
    if (sort === 'name-asc') {
      const byName = left.name.localeCompare(right.name, undefined, { sensitivity: 'base' });
      if (byName !== 0) {
        return byName;
      }
      return left.localId.localeCompare(right.localId, undefined, { numeric: true, sensitivity: 'base' });
    }

    if (sort === 'name-desc') {
      const byName = right.name.localeCompare(left.name, undefined, { sensitivity: 'base' });
      if (byName !== 0) {
        return byName;
      }
      return right.localId.localeCompare(left.localId, undefined, { numeric: true, sensitivity: 'base' });
    }

    const leftRelease = asTimestamp(left.metadata.setReleaseDate);
    const rightRelease = asTimestamp(right.metadata.setReleaseDate);
    if (leftRelease !== rightRelease) {
      return rightRelease - leftRelease;
    }

    const byName = left.name.localeCompare(right.name, undefined, { sensitivity: 'base' });
    if (byName !== 0) {
      return byName;
    }

    return left.localId.localeCompare(right.localId, undefined, { numeric: true, sensitivity: 'base' });
  };
};

// The catalog replaces its array on refresh, so the old index can be collected.
const recentCards = new WeakMap<DeckbuilderCatalogCard[], DeckbuilderCatalogCard[]>();

function recentFirst(cards: DeckbuilderCatalogCard[]) {
  let ordered = recentCards.get(cards);
  if (!ordered) {
    ordered = cards.slice().sort(compareBySort('recent'));
    recentCards.set(cards, ordered);
  }
  return ordered;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const setId = searchParams.get('setId')?.trim();
    const query = normalizeCardNameForLookup(searchParams.get('query') ?? '');
    const identifier = searchParams.get('identifier')?.trim().toLowerCase();
    const identifierParts = identifier?.match(/^([^_]+)_([^_]+)(?:_(?:ph|mph))?$/);
    const normalizeNumber = (value: string) => value.toLowerCase().replace(/^0+(?=\d)/, '');
    const exactName = searchParams.get('exactName') === 'true';
    const rawOffset = Number(searchParams.get('offset'));
    const offset = Number.isSafeInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;
    const artwork = searchParams.get('artwork') === 'true';
    const rawLimit = Number(searchParams.get('limit'));
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(MAX_LIMIT, Math.floor(rawLimit)))
      : DEFAULT_LIMIT;
    const sortParam = searchParams.get('sort')?.trim().toLowerCase() as CardSort | null;
    const sort: CardSort = sortParam === 'name-asc' || sortParam === 'name-desc' || sortParam === 'recent' ? sortParam : 'recent';

    // Local artwork must remain available when the remote catalog is unavailable.
    const supplementalMatches = identifier ? supplementalReplayCards.filter((card) => {
      if (query && normalizeCardNameForLookup(card.name) !== query) return false;
      if (card.id.toLowerCase() === identifier) return true;
      return !!identifierParts && replayCatalogSetIds(card.metadata).includes(identifierParts[1])
        && normalizeNumber(card.localId) === normalizeNumber(identifierParts[2]);
    }) : [];
    if (supplementalMatches.length > 0) {
      return Response.json({
        cards: supplementalMatches.slice(offset, offset + limit), totalInSet: supplementalMatches.length,
        totalMatched: supplementalMatches.length, returned: Math.max(0, Math.min(limit, supplementalMatches.length - offset)), sort, code: 200,
      });
    }

    const isAllSets = !setId || setId === 'all';
    const setCards = isAllSets
      ? await getAllDeckbuilderCards()
      : await getDeckbuilderCardsBySet(setId);
    const safeSetCards = Array.isArray(setCards) ? setCards : [];
    const browse = !identifier && !query && sort === 'recent';
    const ordered = browse ? recentFirst(safeSetCards) : safeSetCards;
    const candidates = artwork ? ordered.filter(card => card.imageUrlHiRes || card.imageUrl) : ordered;
    const filteredCards = identifier
      ? candidates.filter((card) => {
          // A supplied name validates the exact printing; it is never a fallback.
          if (query && normalizeCardNameForLookup(card.name) !== query) return false;
          if (card.id.toLowerCase() === identifier) return true;
          if (!identifierParts) return false;
          const [, set, number] = identifierParts;
          return replayCatalogSetIds(card.metadata).includes(set)
            && normalizeNumber(card.metadata.number ?? card.localId) === normalizeNumber(number);
        })
      : query
      ? candidates.filter((card) => {
          const localId = card.localId.toLowerCase();
          const id = card.id.toLowerCase();
          const name = normalizeCardNameForLookup(card.name);
          if (exactName) return name === query;
          return name.includes(query) || id.includes(query) || localId.includes(query);
        })
      : candidates;

    const sortedCards = browse ? filteredCards : filteredCards.slice().sort(compareBySort(sort));
    const page = sortedCards.slice(offset, offset + limit);
    const cards = artwork ? page.map(({ id, name, imageUrl, imageUrlHiRes, metadata }) => ({
      id, name, imageUrl, imageUrlHiRes,
      metadata: { setCode: metadata.setCode, number: metadata.number },
    })) : page;

    return Response.json(
      {
        cards,
        totalInSet: safeSetCards.length,
        totalMatched: filteredCards.length,
        returned: cards.length,
        sort,
        code: 200,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Failed to search deckbuilder cards:', error);
    return Response.json({ message: 'Failed to load cards', code: 500 }, { status: 500 });
  }
}
