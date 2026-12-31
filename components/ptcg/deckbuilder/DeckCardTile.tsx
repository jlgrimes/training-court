import { useState } from 'react';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';

export type DeckArtwork = {
  name: string;
  imageUrl?: string;
  imageUrlHiRes?: string;
  metadata?: { setCode?: string; setId?: string; number?: string };
};

export const buildImageUrl = (imageUrlHiRes?: string, imageUrl?: string): string | undefined => {
  if (imageUrlHiRes) {
    return imageUrlHiRes;
  }

  if (imageUrl) {
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      return imageUrl;
    }
    return `${imageUrl}/low.png`;
  }

  return undefined;
};

export const deckGrid = 'grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-8';

export function DeckCardTile({ entry }: { entry: DeckArtwork & { qty: number } }) {
  const src = buildImageUrl(entry.imageUrlHiRes, entry.imageUrl);
  const [failed, setFailed] = useState<string>();
  return (
    <div className="relative overflow-hidden rounded-md bg-muted [container-type:inline-size]">
      {src && failed !== src ? (
        <LocalizedCardImage
          card={entry}
          src={src}
          alt={entry.name}
          className="w-full aspect-[5/7] object-contain bg-muted"
          loading="lazy"
          onError={() => setFailed(src)}
        />
      ) : (
        <div className="aspect-[5/7] break-words px-1 pt-2 text-center text-[10cqw] font-medium">{entry.name}</div>
      )}
      <div className="absolute bottom-[7%] left-1/2 flex aspect-square w-1/2 -translate-x-1/2 items-center justify-center rounded-full bg-black/85 text-[26cqw] font-extrabold tabular-nums leading-none text-white shadow">
        {entry.qty}
      </div>
    </div>
  );
}
