import { useQuery } from '@tanstack/react-query';
import { t } from '@/i18n';

const POKEDEX_URL = 'https://www.trainingcourt.app/api/pokedex';

/** Sprite names the website's archetype picker offers (Limitless gen9 sprites). */
export function usePokedex() {
  return useQuery({
    queryKey: ['pokedex'],
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const res = await fetch(POKEDEX_URL);
      if (!res.ok) throw new Error(t('mobile.deck.loadError', 'Could not load Pokémon list'));
      const body = (await res.json()) as { pokedex: string[] };
      return body.pokedex.map((url) => url.split('/').pop()!.replace(/\.png$/, ''));
    },
  });
}

export const normalizeQuery = (q: string) => q.trim().toLowerCase().replace(/[\s.']+/g, '-');
