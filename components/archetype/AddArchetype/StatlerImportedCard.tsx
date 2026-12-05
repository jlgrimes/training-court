'use client';

import React from 'react';
import { useGT } from 'gt-react';
import { ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sprite } from '../sprites/Sprite';
import { statlerListUrl } from '@/lib/statler';

export interface StatlerImportedCardProps {
  code: string;
  /** Comma-separated sprite names, as stored in tournaments.deck. */
  deck: string;
  /** Archetype name from Statler; omitted while it is unknown (the code is always shown). */
  name?: string | null;
  onRemove: () => void;
}

export const StatlerImportedCard = ({ code, deck, name, onRemove }: StatlerImportedCardProps) => {
  const gt = useGT();
  const removeLabel = gt('Use a different deck', { $id: 'tournaments.deck.statler.remove' });

  return (
    <div className="flex items-center gap-3 rounded-md border border-input p-3" data-testid="statler-imported-card">
      <Sprite name={deck} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-mono text-muted-foreground" data-testid="statler-code">{code}</span>
        {name && <span className="truncate text-sm font-semibold">{name}</span>}
        <a
          className="inline-flex items-center gap-1 text-sm underline"
          href={statlerListUrl(code)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {gt('View on Statler', { $id: 'tournaments.deck.statler.view' })}
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0"
        aria-label={removeLabel}
        title={removeLabel}
        onClick={onRemove}
      >
        <X className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );
};
