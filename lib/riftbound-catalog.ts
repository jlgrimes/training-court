import type { TablesInsert } from '@/database.types';

type Card = TablesInsert<'riftbound_cards'>;
type Printing = TablesInsert<'riftbound_card_printings'>;
type Translation = TablesInsert<'riftbound_card_localizations'>;
type Source = Record<string, unknown>;

function object(value: unknown): Source {
  if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('object');
  return value as Source;
}

function required(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw Error(field);
  return value.trim();
}

function list(value: unknown): string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) throw Error('list');
  return value;
}

function text(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function art(id: unknown, size: 'full' | '240w') {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id)
    ? `https://openrift.app/media/cards/${id}-${size}.webp` : null;
}

const sourceId = (key: string) => 'openrift:' + required(key, 'id');

export function normalizeCatalog(input: unknown) {
  const payload = object(input);
  if (!Array.isArray(payload.sets)) throw Error('sets');
  const sets = new Map<string, string>();
  for (const entry of payload.sets) {
    const set = object(entry);
    sets.set(required(set.id, 'setId'), required(set.slug, 'setSlug'));
  }

  // OpenRift supplies identity in the object keys. Never group by translated name,
  // artwork, collector number, or a slug that may change after an erratum.
  const cards = new Map<string, Card>();
  const tags = new Map<string, string[]>();
  for (const [key, value] of Object.entries(object(payload.cards))) {
    const card = object(value);
    const types = list(card.types).map(t => t.toLowerCase());
    const card_type = types.find(type => type === 'legend' || type === 'battlefield') ?? types[0];
    const slug = required(card.slug, 'slug');
    tags.set(key, list(card.tags ?? []));
    cards.set(key, {
      id: sourceId(key), name: required(card.name, 'name'), card_type: required(card_type, 'type'),
      domains: list(card.domains), rules_text: null,
      attributes: {
        source: 'openrift', slug, types, superTypes: list(card.superTypes ?? []),
        tags: tags.get(key)!, keywords: list(card.keywords ?? []),
        energy: typeof card.energy === 'number' ? card.energy : null,
        power: typeof card.power === 'number' ? card.power : null,
        might: typeof card.might === 'number' ? card.might : null,
      },
    });
  }

  const printings: Printing[] = [];
  const localizations: Translation[] = [];
  const ranks = new Map<string, number>();
  const languageCodes = new Map([['sc', 'zh-Hans'], ['tc', 'zh-Hant'], ['kr', 'ko']]);
  const languages = new Set<string>();
  const byCard = new Map<string, Map<string, { name: string; rank: number; code: string }>>();
  const rawPrintings = Object.entries(object(payload.printings));
  for (const [key, value] of rawPrintings) {
    const front = object(value);
    // Multiple printings share the same face. A printing can also have a
    // second card on the back, so key rows by physical printing and side.
    const faces = front.side2 ? [front, object(front.side2)] : [front];
    for (const face of faces) {
      const cardId = required(face.cardId, 'cardId');
      const card = cards.get(cardId);
      const set = sets.get(required(face.setId, 'setId'));
      if (!card || !set) throw Error('unresolved_reference');
      const id = sourceId(key) + (face === front ? ':1' : ':2');
      const language = required(face.language, 'language').toLowerCase();
      const locale = languageCodes.get(language) ?? language;
      languages.add(locale);
      const code = text(face.shortCode) ?? required(face.publicCode, 'code');
      const number = code.startsWith(set + '-') ? code.slice(set.length + 1) : code;
      const printedName = text(face.printedName);
      const name = printedName ?? card.name;
      const rules = [text(face.printedRulesText), text(face.printedEffectText)].filter(Boolean).join('\n') || null;
      const image = (Array.isArray(face.images) && face.images.length ? object(face.images[0]).imageId : null)
        ?? face.fallbackImageId;
      const image_url = art(image, 'full');
      const thumbnail_url = art(image, '240w');
      printings.push({
        id, card_id: card.id, set_code: set, collector_number: number || code,
        variant: text(face.artVariant), rarity: text(face.rarity), image_url, thumbnail_url,
      });
      localizations.push({ printing_id: id, locale, name, rules_text: rules, image_url, thumbnail_url });
      const rank = typeof face.canonicalRank === 'number' ? face.canonicalRank : Number.MAX_SAFE_INTEGER;
      if (locale === 'en' && rules && rank < (ranks.get(cardId) ?? Infinity)) {
        card.rules_text = rules;
        ranks.set(cardId, rank);
      }
      if (card.card_type !== 'legend' && card.card_type !== 'battlefield') continue;
      if (!printedName && locale !== 'en') continue;
      const names = byCard.get(cardId) ?? new Map<string, { name: string; rank: number; code: string }>();
      if (rank < (names.get(locale)?.rank ?? Infinity)) names.set(locale, { name, rank, code });
      byCard.set(cardId, names);
    }
  }

  const rows = Array.from(cards.values());
  const archetypes = rows.filter(c => c.card_type === 'legend').map(c => ({ legend_card_id: c.id }));
  const battlefields = rows.filter(c => c.card_type === 'battlefield').length;
  if (!archetypes.length || !battlefields || !printings.length || !languages.has('en')) throw Error('incomplete');
  const choices = Array.from(cards, ([key, card]) => {
    const localized = byCard.get(key);
    return {
      id: card.id, type: card.card_type, name: card.name, tags: tags.get(key)!,
      domains: card.domains ?? [],
      names: Object.fromEntries(Array.from(localized ?? [], ([lang, item]) => [lang, item.name] as const)),
      code: localized?.get('en')?.code ?? localized?.values().next().value?.code ?? '',
    };
  }).filter(c => c.type === 'legend' || c.type === 'battlefield')
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    cards: rows, printings, localizations, archetypes,
    summary: {
      cards: rows.length, sets: sets.size, printings: rawPrintings.length, faces: printings.length,
      legends: archetypes.length, battlefields, languages: Array.from(languages).sort(), choices,
    },
  };
}

export type Catalog = ReturnType<typeof normalizeCatalog>;
