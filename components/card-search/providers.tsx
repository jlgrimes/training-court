import { useState, type ImgHTMLAttributes } from 'react';
import type { GameId } from '@/lib/game-preferences';
import type { ArtworkCard } from '@/lib/language-preferences';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';
import { buildImageUrl } from '@/components/ptcg/deckbuilder/DeckCardTile';

export type CardScan = ArtworkCard & { id: string; imageUrl?: string; imageUrlHiRes?: string };
type ImageProps = ImgHTMLAttributes<HTMLImageElement> & { card: ArtworkCard | undefined };

function PocketImage({ card, src, onError, ...props }: ImageProps) {
  const [failed, setFailed] = useState<string>();
  const { setCode, number } = card?.metadata ?? {};
  const set = setCode?.replace(/^PROMO-/, 'P-');
  const fallback = set && number
    ? `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/pocket/${set}/${set}_${number}_EN.png`
    : undefined;
  return <img {...props} src={failed === src && fallback ? fallback : src} onError={event => {
    if (fallback && src !== failed) setFailed(src);
    else onError?.(event);
  }} />;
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
    defaultArt: 'https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/images/webp/cards/a1/001.webp',
  },
};
