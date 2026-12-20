import type { PlayCard } from './riftbound-scans';

// Only tournament choices and their canonical English printing are needed.
// Keep gameplay rows separate from the privileged catalog import.
export function catalogRows(cards: PlayCard[]) {
  return {
    cards: cards.map(c => ({
      id: c.id, card_type: c.type, name: c.name, domains: c.domains,
      attributes: { source: 'openrift', champion: c.champion, code: c.code },
    })),
    printings: cards.map(c => ({
      id: 'riot:' + c.code, card_id: c.id, image_url: c.image, thumbnail_url: c.thumbnail,
      set_code: c.code.split('-')[0], collector_number: c.code.split('-').slice(1).join('-') || c.code,
    })),
    translations: cards.map(c => ({
      printing_id: 'riot:' + c.code, locale: 'en', name: c.name,
      image_url: c.image, thumbnail_url: c.thumbnail,
    })),
    legends: cards.filter(c => c.type === 'legend').map(c => ({ legend_card_id: c.id })),
  };
}
