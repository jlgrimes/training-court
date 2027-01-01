import type { ImgHTMLAttributes } from 'react';
import type { GameId } from '@/lib/game-preferences';
import type { ArtworkCard } from '@/lib/language-preferences';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';
import { buildImageUrl } from '@/components/ptcg/deckbuilder/DeckCardTile';

export type CardScan = ArtworkCard & { id: string; imageUrl?: string; imageUrlHiRes?: string };
type ImageProps = ImgHTMLAttributes<HTMLImageElement> & { card: ArtworkCard | undefined };

function PocketImage({ card: _card, ...props }: ImageProps) {
  // Pocket has its own printings. Never look them up in the physical TCG scan catalog.
  return <img {...props} />;
}

type Provider = {
  searchUrl: (params: URLSearchParams, artwork: boolean, language: string) => string;
  imageUrl: (card: CardScan) => string | undefined;
  Image: (props: ImageProps) => React.JSX.Element;
  defaultArt: string;
};

export const cardProviders: Record<GameId, Provider> = {
  'pokemon-tcg': {
    searchUrl(params, artwork) {
      if (artwork) params.set('artwork', 'true');
      return '/api/ptcg/cards/search?' + params;
    },
    imageUrl: card => buildImageUrl(card.imageUrlHiRes, card.imageUrl),
    Image: LocalizedCardImage,
    defaultArt: '/images/replay/mee-003.webp',
  },
  'pokemon-pocket': {
    searchUrl(params, _artwork, language) {
      params.set('lang', language);
      return '/api/pocket/cards/search?' + params;
    },
    imageUrl: card => card.imageUrl,
    Image: PocketImage,
    defaultArt: 'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/pocket/A1/A1_001_EN.png',
  },
};
