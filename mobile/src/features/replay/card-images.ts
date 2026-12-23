import { replayCardKey, type ReplayCard, type ReplayCardEvidence, type ReplayPrintingContext } from '@training-court/core';
import { useQuery } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';

import { env } from '@/lib/env';

export type CatalogCard = {
  id: string;
  name: string;
  imageUrl?: string;
  imageUrlHiRes?: string;
  /** The printing (the website's replay lookup returns it), used to find the same card in another language. */
  metadata?: { setCode?: string; number?: string };
};
export type CardsByKey = Record<string, CatalogCard | null>;

const base = () => env.webUrl.replace(/\/$/, '');

/** Card art URL; the website serves a few supplemental energies from its own /images path. */
export function cardImageUrl(card: CatalogCard | null | undefined, hiRes = false) {
  const url = hiRes ? card?.imageUrlHiRes || card?.imageUrl : card?.imageUrl || card?.imageUrlHiRes;
  if (!url) return undefined;
  return url.startsWith('/') ? base() + url : url;
}

/** Card languages the website's /card-art route serves (lib/language-preferences.ts cardCatalogs). */
const ARTWORK_LANGUAGES = ['fr', 'es', 'de', 'ja', 'ko', 'pt', 'zh-Hans', 'zh-Hant', 'it', 'id', 'th'] as const;

type DeviceLocale = { languageCode: string | null; languageScriptCode?: string | null; regionCode?: string | null };

/**
 * The card language for the device's preferred languages, like the website's default ("follow the system",
 * resolveSystemCardLanguage): the first language that has card art, or English.
 */
export function resolveCardLanguage(locales: DeviceLocale[]): string {
  for (const l of locales) {
    const code = l.languageCode?.toLowerCase();
    if (!code) continue;
    if (code === 'en') return 'en';
    if (code === 'zh') {
      return l.languageScriptCode === 'Hant' || (!l.languageScriptCode && ['TW', 'HK', 'MO'].includes(l.regionCode ?? '')) ? 'zh-Hant' : 'zh-Hans';
    }
    const language = code === 'in' ? 'id' : code; // legacy Android code for Indonesian
    if ((ARTWORK_LANGUAGES as readonly string[]).includes(language)) return language;
  }
  return 'en';
}

let deviceCardLanguage: string | undefined;
/** Tests only: pretend the device prefers this card language (undefined reads the device again). */
export function setCardLanguageForTests(language: string | undefined) {
  deviceCardLanguage = language;
}

export function cardLanguage() {
  if (deviceCardLanguage === undefined) {
    try {
      deviceCardLanguage = resolveCardLanguage(getLocales());
    } catch {
      deviceCardLanguage = 'en';
    }
  }
  return deviceCardLanguage;
}

/** The same printing in the card language, from the website's /card-art route (it 404s when there is none). */
export function localizedCardImageUrl(card: CatalogCard | null | undefined, language: string) {
  const { setCode, number } = card?.metadata ?? {};
  if (!card || language === 'en' || !(ARTWORK_LANGUAGES as readonly string[]).includes(language) || !setCode || !number) return undefined;
  const set = setCode.toUpperCase();
  const params: Record<string, string> = { lang: language, set, number, name: card.name };
  // Same cache key as the website (lib/language-preferences.ts localizedImageUrl).
  if (set === 'MEG' && /^99[1-8]$/.test(number)) params.v = '2';
  const query = Object.entries(params).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  return base() + '/card-art?' + query;
}

/**
 * The website's replay card lookup (POST /api/ptcg/cards/replay, up to 512 cards per call). Name-only cards carry
 * what the log proves about their printing (collectReplayCardEvidence), with the log's format and date.
 */
export async function fetchReplayCards(
  cards: Pick<ReplayCard, 'name' | 'identifier'>[],
  evidence: Record<string, ReplayCardEvidence> = {},
  context: ReplayPrintingContext = {},
): Promise<CardsByKey> {
  const out: CardsByKey = {};
  const lookups = cards.map(({ name, identifier }) => ({ name, identifier, evidence: identifier ? undefined : evidence[replayCardKey({ name })] }));
  for (let i = 0; i < lookups.length; i += 512) {
    const res = await fetch(base() + '/api/ptcg/cards/replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cards: lookups.slice(i, i + 512), format: context.format ?? undefined, playedAt: context.playedAt ?? undefined }),
    });
    if (!res.ok) throw new Error('Failed to load replay card images (' + res.status + ')');
    const body = (await res.json()) as { cardsByKey?: CardsByKey };
    Object.assign(out, body.cardsByKey ?? {});
  }
  return out;
}

export function useReplayCardImages(
  cards: Pick<ReplayCard, 'name' | 'identifier'>[],
  evidence: Record<string, ReplayCardEvidence> = {},
  context: ReplayPrintingContext = {},
) {
  const keys = cards.map(replayCardKey).sort();
  const q = useQuery({
    queryKey: ['replay-card-images', keys, evidence, context.format ?? null, context.playedAt ?? null],
    queryFn: () => fetchReplayCards(cards, evidence, context),
    enabled: cards.length > 0,
    staleTime: Infinity,
    gcTime: 7 * 86_400_000,
  });
  return q.data ?? {};
}
