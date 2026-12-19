import { replayCardKey, type ReplayCard, type ReplayCardEvidence, type ReplayPrintingContext } from '@training-court/core';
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
