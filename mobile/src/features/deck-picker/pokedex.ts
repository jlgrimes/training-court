import { megaFirst } from '@training-court/core';
import { defaultShouldDehydrateQuery, queryOptions, useQuery, useQueryClient, type Query } from '@tanstack/react-query';
import { useEffect } from 'react';

import { t } from '@/i18n';

const POKEDEX_URL = 'https://www.trainingcourt.app/api/pokedex';
const DAY = 86_400_000;

/**
 * Sprite names the website's archetype picker offers. The list is saved on the device with the rest
 * of the query cache: the saved copy shows right away while a stale one refreshes in the background.
 */
const pokedexQuery = queryOptions({
  queryKey: ['pokedex'],
  staleTime: DAY,
  gcTime: Infinity,
  queryFn: async () => {
    const res = await fetch(POKEDEX_URL);
    if (!res.ok) throw new Error(t('mobile.deck.loadError', 'Could not load Pokémon list'));
    const body = (await res.json()) as { pokedex: string[] };
    return body.pokedex.map((url) => url.split('/').pop()!.replace(/\.png$/, ''));
  },
});

export const usePokedex = () => useQuery(pokedexQuery);

/**
 * Which queries to save on the device. By default a query whose last fetch failed is left out, which
 * would delete the saved list after one offline launch; keep it as long as it has names.
 */
export const shouldSaveQuery = (query: Query) => defaultShouldDehydrateQuery(query) || (query.queryKey[0] === pokedexQuery.queryKey[0] && query.state.data !== undefined);

/** Refreshes the saved list once per app launch, after the first screen is up (`ready`). */
export function useRefreshPokedexOnLaunch(ready: boolean) {
  const client = useQueryClient();
  useEffect(() => {
    if (ready) void client.prefetchQuery({ ...pokedexQuery, staleTime: 0 });
  }, [ready, client]);
}

export const normalizeQuery = (q: string) => q.trim().toLowerCase().replace(/[\s.']+/g, '-');

/** Names matching a search, best first. Either order finds a Mega: "mega rayquaza" or "rayquaza mega". */
export function searchPokedex(names: string[], query: string): string[] {
  const q = normalizeQuery(query);
  if (!q) return [];
  const starts = names.filter((n) => n.startsWith(q) || megaFirst(n).startsWith(q));
  const contains = names.filter((n) => !starts.includes(n) && (n.includes(q) || megaFirst(n).includes(q)));
  return [...starts, ...contains];
}
