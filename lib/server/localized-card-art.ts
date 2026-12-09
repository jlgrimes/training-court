import { unstable_cache } from 'next/cache';
import { cardCatalogs, type ArtworkLanguage } from '@/lib/language-preferences';
import { normalizeCardNameForLookup } from '@/lib/ptcg/card-name';

// CardCorpus supplies exact counterpart links by printing. The English catalog remains
// the source of deck IDs and import/export data. https://github.com/cardcorpus/pokemon-card-dataset
const base = 'https://pokemon.cardcorpus.com/v1';
const day = 86400;

type SetSummary = { id: string; code?: string; language: string };
type SourceCard = {
  id: string; name: string; number?: { short?: string }; painting?: { id: string }; language: string;
};
type CardPointer = { set: string; id: string };
type Print = CardPointer & {
  language: string;
  painting?: { id: string };
  picture?: { front?: { image?: string; of?: { set: string; card: string } } };
  links?: { counterparts?: Record<string, CardPointer> };
};
type Painting = { prints: Record<string, Record<string, Print>> };

async function read<T>(path: string, cache: RequestCache = 'force-cache'): Promise<T> {
  const response = await fetch(`${base}/${path}.json`, {
    cache, ...(cache === 'force-cache' && { next: { revalidate: day } }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`CardCorpus returned ${response.status}`);
  return response.json();
}

// Some full set files exceed Next's data-cache limit. Cache only the small index
// of identities needed to find an image.
const getSetCards = unstable_cache(async (set: string) => {
  const data = await read<{ cards: SourceCard[] }>(`sets/${set}`, 'no-store');
  return data.cards.filter(card => card.language === 'en' && card.painting && card.number?.short)
    .map(card => ({
      id: card.id, name: normalizeCardNameForLookup(card.name),
      number: card.number!.short!.toLowerCase().replace(/^0+(?=\d)/, ''), painting: card.painting!.id,
    }));
}, ['localized-card-set-v1'], { revalidate: day });

type ArtResult = { url: string } | { reason: 'set-mismatch' | 'printing-mismatch' | 'missing-counterpart' | 'invalid-scan' };

export async function localizedCardArt(code: string, number: string, name: string, language: ArtworkLanguage): Promise<ArtResult> {
  // Dillonzer numbers MEG Basic Energy 991–998. CardCorpus catalogs them
  // separately in MEE, with some languages only available in SVE.
  if (code === 'MEG' && /^99[1-8]$/.test(number) && /^basic (grass|fire|water|lightning|psychic|fighting|darkness|metal) energy$/.test(normalizeCardNameForLookup(name))) {
    const index = Number(number) - 990;
    // MEE Metal has no Korean, Indonesian or Thai counterpart. SVE 016 does.
    const alternate = index === 8 && ['ko', 'id', 'th'].includes(language);
    code = alternate || language === 'zh-Hans' ? 'SVE' : 'MEE';
    number = String(index + (alternate ? 8 : 0));
  }

  const { sets } = await read<{ sets: SetSummary[] }>('sets/english');
  const matches = sets.filter(set => set.language === 'en' && set.code === code);
  if (matches.length !== 1) return { reason: 'set-mismatch' };

  const set = matches[0].id;
  const normalizedName = normalizeCardNameForLookup(name);
  const normalizedNumber = number.toLowerCase().replace(/^0+(?=\d)/, '');
  const cards = (await getSetCards(set)).filter(card => card.number === normalizedNumber && card.name === normalizedName);
  if (cards.length !== 1) return { reason: 'printing-mismatch' };

  const card = cards[0];
  const { prints } = await read<Painting>(`paintings/${card.painting}`);
  const target = prints[set]?.[card.id]?.links?.counterparts?.[cardCatalogs[language]];
  if (!target) return { reason: 'missing-counterpart' };
  const print = prints[target.set]?.[target.id];
  const front = print?.picture?.front;
  if (!front?.image || print?.language !== language || (print.painting && print.painting.id !== card.painting)) return { reason: 'invalid-scan' };
  if (front.of && (front.of.set !== print.set || front.of.card !== print.id)) return { reason: 'invalid-scan' };
  if (!/^[a-f0-9]{32}$/.test(front.image)) return { reason: 'invalid-scan' };
  return { url: `https://img.cardcorpus.com/s1/960/${front.image}.avif` };
}
