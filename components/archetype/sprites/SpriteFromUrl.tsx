'use client';

import { cn } from "@/lib/utils";
import { HelpCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { imgSrcToPkmnName, isCustomSpriteUrl, spriteFallbackUrl } from "./sprites.utils";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../../ui/hover-card";

interface SpriteProps {
  url: string | null | undefined;
  faded?: boolean;
  small?: boolean;
  hatSrc?: string;
  hatOffsetX?: number;
  hatOffsetY?: number;
  hatScale?: number;
}

// Sprites that failed to load this session. Shared so every other row with the same Pokémon goes
// straight to its fallback instead of flashing a broken image first.
const missingSprites = new Set<string>();

const firstLoadableSprite = (url: string) => {
  let next: string | undefined = url;
  while (next && missingSprites.has(next)) next = spriteFallbackUrl(next);
  return next;
};

export const SpriteFromUrl = (props: SpriteProps) => {
  const [, setMissingCount] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const src = props.url ? firstLoadableSprite(props.url) : undefined;

  const markMissing = useCallback((failedSrc: string) => {
    missingSprites.add(failedSrc);
    setMissingCount((count) => count + 1);
  }, []);

  useEffect(() => {
    // An image that already failed before React attached onError (e.g. while hydrating) never fires it.
    const img = imgRef.current;
    if (src && img?.complete && img.naturalWidth === 0) markMissing(src);
  }, [src, markMissing]);

  if (!props.url) return (
    <HoverCard>
      <HoverCardTrigger className="flex justify-center w-[40px]" ><HelpCircle className="h-6 w-6 stroke-slate-600" /></HoverCardTrigger>
      <HoverCardContent>
        Deck is unknown. Report this in the "Feedback" tab so we can add it!
      </HoverCardContent>
    </HoverCard>
  );

  const name = imgSrcToPkmnName(props.url);
  const sizeClass = props.small ? 'h-[27px] w-[27px]' : 'h-[40px] w-[40px]';

  // No sprite exists for this name (e.g. a free-text deck name): a placeholder, never a broken image.
  if (!src) return (
    <span role="img" aria-label={name} title={name} className={cn('inline-flex items-center justify-center', props.faded && 'opacity-40', sizeClass)}>
      <HelpCircle aria-hidden className={cn('stroke-slate-600', props.small ? 'h-5 w-5' : 'h-6 w-6')} />
    </span>
  );

  return (
    <div className="relative inline-flex">
      <img key={src} ref={imgRef} src={src} alt={name} onError={() => markMissing(src)} className={cn(
        'pixel-image',
        props.faded && 'opacity-40',
        sizeClass,
        'object-contain'
      )} />
      {props.hatSrc && !isCustomSpriteUrl(src) && (
        <img
          src={props.hatSrc}
          alt="hat"
          className="pointer-events-none absolute"
          style={{
            transform: `translate(${props.hatOffsetX ?? 0}px, ${props.hatOffsetY ?? 0}px) scale(${props.hatScale ?? 1})`,
            transformOrigin: 'top left',
          }}
        />
      )}
    </div>
  )
}
