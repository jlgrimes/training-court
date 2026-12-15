import { replayCardKey, type ReplayCard } from '@training-court/core';
import { useQuery } from '@tanstack/react-query';

import { env } from '@/lib/env';

export type CatalogCard = { id: string; name: string; imageUrl?: string; imageUrlHiRes?: string };
export type CardsByKey = Record<string, CatalogCard | null>;

const base = () => env.webUrl.replace(/\/$/, '');

/** Card art URL; the website serves a few supplemental energies from its own /images path. */
export function cardImageUrl(card: CatalogCard | null | undefined, hiRes = false) {
  const url = hiRes ? card?.imageUrlHiRes || card?.imageUrl : card?.imageUrl || card?.imageUrlHiRes;
  if (!url) return undefined;
  return url.startsWith('/') ? base() + url : url;
}

/** The website's replay card lookup (POST /api/ptcg/cards/replay, up to 512 cards per call). */
export async function fetchReplayCards(cards: Pick<ReplayCard, 'name' | 'identifier'>[]): Promise<CardsByKey> {
  const out: CardsByKey = {};
  for (let i = 0; i < cards.length; i += 512) {
    const res = await fetch(base() + '/api/ptcg/cards/replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cards: cards.slice(i, i + 512).map(({ name, identifier }) => ({ name, identifier })) }),
    });
    if (!res.ok) throw new Error('Failed to load replay card images (' + res.status + ')');
    const body = (await res.json()) as { cardsByKey?: CardsByKey };
    Object.assign(out, body.cardsByKey ?? {});
  }
  return out;
}

export function useReplayCardImages(cards: Pick<ReplayCard, 'name' | 'identifier'>[]) {
  const keys = cards.map(replayCardKey).sort();
  const q = useQuery({
    queryKey: ['replay-card-images', keys],
    queryFn: () => fetchReplayCards(cards),
    enabled: cards.length > 0,
    staleTime: Infinity,
    gcTime: 7 * 86_400_000,
  });
  return q.data ?? {};
}
