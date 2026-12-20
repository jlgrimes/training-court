import type { Catalog } from './riftbound-catalog';

export type PlayCard = {
  id: string;
  name: string;
  champion: string;
  type: 'legend' | 'battlefield';
  domains: string[];
  code: string;
  image: string;
  thumbnail: string;
};

type GalleryCard = {
  cardType?: { type?: { id: string }[] };
  name?: string;
  publicCode?: string;
  cardImage?: { url?: string };
};

export function scanUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.origin !== 'https://cmsassets.rgpub.io' || url.username || url.password ||
        !url.pathname.startsWith('/sanity/images/')) return null;
    return url.href;
  } catch { return null; }
}

const titleKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

// Match within a card type. Prefer the canonical English printing. The gallery
// also includes signed, alternate and oversized versions of the same design.
export function matchScans(choices: Catalog['summary']['choices'], gallery: GalleryCard[]) {
  const cards: PlayCard[] = [];
  const valid = gallery.filter(c => c.publicCode && c.name && scanUrl(c.cardImage?.url));
  for (const choice of choices) {
    const { id, name, type, domains, tags } = choice;
    if (type !== 'legend' && type !== 'battlefield') continue;
    const candidates = valid.filter(c => c.cardType?.type?.some(t => t.id === type));
    const sameCode = candidates.find(c => c.publicCode!.split('/')[0] === choice.code);
    const match = sameCode ?? candidates.filter(c => titleKey(c.name!) === titleKey(name))
      .sort((a, b) => a.publicCode!.localeCompare(b.publicCode!))[0];
    if (!match) continue;
    const image = scanUrl(match.cardImage?.url)!;
    const thumb = new URL(image);
    thumb.searchParams.set('w', type === 'legend' ? '320' : '480');
    thumb.searchParams.set('fm', 'webp');
    cards.push({
      id, name: match.name!, type, domains, champion: type === 'legend' ? tags.join(' · ') : '',
      code: match.publicCode!.split('/')[0], image, thumbnail: thumb.href,
    });
  }
  return cards.sort((a, b) => (a.champion || a.name).localeCompare(b.champion || b.name));
}
