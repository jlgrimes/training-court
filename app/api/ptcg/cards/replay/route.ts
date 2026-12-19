import { getAllDeckbuilderCards, type DeckbuilderCatalogCard } from '@/lib/server/ptcg-card-catalog';
import { supplementalReplayCards } from '@/lib/server/replay-card-images';
import { replayCatalogSetIds } from '@/lib/ptcg/replay-card-lookup';
import { normalizeCardNameForLookup } from '@/lib/ptcg/card-name';
import { indexPrintingSets, printingLegality, rankPrintings, type PrintingSetIndex, type ReplayCardEvidence } from '@/lib/ptcg/card-printing';
import { replayCardKey } from '@/components/battle-logs/Replay/card-identity';

type Lookup = { name: string; identifier?: string; evidence?: ReplayCardEvidence };
const numberKey = (value: string) => value.toLowerCase().replace(/^0+(?=\d)/, '');
const identifierKey = (value: string) => {
  const match = value.toLowerCase().match(/^([^_]+)_([^_]+)(?:_(?:ph|mph))?$/);
  return match ? `${match[1]}_${numberKey(match[2])}` : value.toLowerCase();
};
const isOptionalString = (value: unknown, max: number) => value === undefined || value === null || (typeof value === 'string' && value.length <= max);
const isCount = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10_000);
const isEvidence = (evidence: unknown) => {
  if (evidence === undefined) return true;
  if (!evidence || typeof evidence !== 'object') return false;
  const { moves, minHp } = evidence as ReplayCardEvidence;
  return isCount(minHp) && (moves === undefined || (Array.isArray(moves) && moves.length <= 32 && moves.every((move) =>
    !!move && typeof move.name === 'string' && move.name.length > 0 && move.name.length <= 100 && isCount(move.baseDamage))));
};
const setIndexes = new WeakMap<DeckbuilderCatalogCard[], PrintingSetIndex>();

export async function POST(request: Request) {
  let cards: Lookup[];
  let context: { format?: string | null; playedAt?: string | null };
  try {
    const body = await request.json();
    if (!Array.isArray(body?.cards) || body.cards.length > 512 || body.cards.some((card: Lookup) =>
      !card || typeof card.name !== 'string' || !card.name.trim() || card.name.length > 200
      || (card.identifier !== undefined && (typeof card.identifier !== 'string' || card.identifier.length > 100))
      || !isEvidence(card.evidence))
      || !isOptionalString(body.format, 40) || !isOptionalString(body.playedAt, 40)) {
      return Response.json({ message: 'Expected up to 512 card lookups' }, { status: 400 });
    }
    cards = body.cards;
    context = { format: body.format, playedAt: body.playedAt };
  } catch {
    return Response.json({ message: 'Invalid JSON body' }, { status: 400 });
  }
  if (!cards.length) return Response.json({ cardsByKey: {} });

  try {
    const byIdentifier = new Map<string, DeckbuilderCatalogCard[]>();
    const byName = new Map<string, DeckbuilderCatalogCard[]>();
    const index = (card: DeckbuilderCatalogCard) => {
      const identifiers = new Set([identifierKey(card.id), ...replayCatalogSetIds(card.metadata)
        .map((set) => `${set}_${numberKey(card.metadata.number ?? card.localId)}`)]);
      identifiers.forEach((key) => byIdentifier.set(key, [...(byIdentifier.get(key) ?? []), card]));
      const name = normalizeCardNameForLookup(card.name);
      byName.set(name, [...(byName.get(name) ?? []), card]);
    };
    supplementalReplayCards.forEach(index);
    const hasLocal = (lookup: Lookup) => lookup.identifier && byIdentifier.get(identifierKey(lookup.identifier))
      ?.some((card) => normalizeCardNameForLookup(card.name) === normalizeCardNameForLookup(lookup.name));
    let catalog: DeckbuilderCatalogCard[] = [];
    if (cards.some((card) => !hasLocal(card))) {
      catalog = await getAllDeckbuilderCards();
      catalog.forEach(index);
    }
    let isLegal: ((card: DeckbuilderCatalogCard) => boolean) | undefined;
    const legality = () => {
      if (!isLegal) {
        const sets = setIndexes.get(catalog) ?? indexPrintingSets(catalog);
        setIndexes.set(catalog, sets);
        isLegal = printingLegality(context, sets);
      }
      return isLegal;
    };
    const cardsByKey = Object.fromEntries(cards.map((lookup) => {
      const name = normalizeCardNameForLookup(lookup.name);
      const candidates = lookup.identifier ? byIdentifier.get(identifierKey(lookup.identifier)) : byName.get(name);
      const matches = (candidates ?? []).filter((card) => normalizeCardNameForLookup(card.name) === name);
      // A name-only log does not say which printing was played: rank by the log's evidence,
      // then legality in its format on the day it was played, then the newest printing.
      const card = !lookup.identifier && matches.length > 1 ? rankPrintings(matches, lookup.evidence, legality())[0] : matches[0];
      return [replayCardKey(lookup), card ? {
        id: card.id, name: card.name, imageUrl: card.imageUrl, imageUrlHiRes: card.imageUrlHiRes,
        metadata: { setCode: card.metadata.setCode, number: card.metadata.number ?? card.localId },
      } : null];
    }));
    return Response.json({ cardsByKey });
  } catch (error) {
    console.error('Failed to resolve replay cards:', error);
    return Response.json({ message: 'Failed to load replay cards' }, { status: 503 });
  }
}
