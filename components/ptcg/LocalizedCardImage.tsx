'use client';

import { useContext, useState, type ImgHTMLAttributes } from 'react';
import { CardLanguageContext } from '@/components/ptcg/card-language-context';

import { localizedImageUrl, type ArtworkCard } from '@/lib/language-preferences';

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  card: ArtworkCard | undefined;
};

export function LocalizedCardImage({ card, src, alt, onError, ...props }: Props) {
  const language = useContext(CardLanguageContext);
  const [failed, setFailed] = useState<string>();
  const localized = localizedImageUrl(card, language);
  const showLocalized = localized && localized !== failed;
  return <img {...props} src={showLocalized ? localized : src} alt={alt}
    onError={event => {
      if (showLocalized) {
        // img.onerror cannot distinguish a route failure from a failed CDN download.
        console.debug('[card-art] Localized image failed, using English', {
          set: card?.metadata?.setCode, number: card?.metadata?.number, language,
        });
        setFailed(localized);
      } else onError?.(event);
    }} />;
}
