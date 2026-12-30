'use client';

import { useEffect, useState } from 'react';
import { ClipboardCopy } from 'lucide-react';
import { useGT } from 'gt-react';
import { parseSharedDeck } from '@/components/ptcg/deckbuilder/sharedDeck';
import { DeckCardTile, buildImageUrl, deckGrid, type DeckArtwork } from '@/components/ptcg/deckbuilder/DeckCardTile';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';
import { toPtcgLivePrinting } from '@/lib/ptcg/ptcg-live-printing';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

function printing(code: string, number: string) {
  const live = toPtcgLivePrinting(code.toUpperCase(), number);
  return live.setCode + ' ' + live.number.toUpperCase().replace(/^0+(?=\d)/, '');
}

function indexArtwork(entries: DeckArtwork[]) {
  const byPrinting = new Map<string, DeckArtwork>();
  for (const entry of entries) {
    const { setCode, setId, number } = entry.metadata ?? {};
    if (!number) continue;
    for (const code of [setCode, setId]) {
      if (code) byPrinting.set(printing(code, number), entry);
    }
  }
  return byPrinting;
}

export default function SharedDeckPage() {
  const gt = useGT();
  const { toast } = useToast();
  const [deck, setDeck] = useState<ReturnType<typeof parseSharedDeck>>();

  const [artwork, setArtwork] = useState<Map<string, DeckArtwork>>();
  const [preview, setPreview] = useState<DeckArtwork | null>(null);

  useEffect(() => {
    function readLink() {
      setArtwork(undefined);
      setPreview(null);
      setDeck(parseSharedDeck(window.location.hash));
    }
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  useEffect(() => {
    if (!deck) return;
    const controller = new AbortController();
    async function resolveArtwork(text: string) {
      try {
        const response = await fetch('/api/ptcg/cards/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decklist: text }),
          signal: controller.signal,
        });
        const entries = response.ok ? (await response.json()).entries : [];
        if (!controller.signal.aborted) setArtwork(indexArtwork(entries));
      } catch {
        if (!controller.signal.aborted) setArtwork(new Map());
      }
    }
    void resolveArtwork(deck.text);
    return () => controller.abort();
  }, [deck]);

  async function copy() {
    if (!deck) return;
    try {
      await navigator.clipboard.writeText(deck.text);
      toast({ title: gt('Decklist copied', { $id: 'deckbuilder.share.copied' }) });
    } catch {
      toast({ title: gt('Could not copy to clipboard', { $id: 'deckbuilder.share.error' }), variant: 'destructive' });
    }
  }

  const cards = deck?.groups.flatMap(group => group.cards) ?? [];
  const count = cards.reduce((sum, card) => sum + card.quantity, 0);

  return (
    <article className="w-full space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{gt('Shared deck', { $id: 'deckbuilder.share.title' })}</h1>
        {deck && (
          <Button size="sm" variant="outline" onClick={copy}>
            <ClipboardCopy className="mr-2 size-4" />
            {gt('Copy to clipboard', { $id: 'deckbuilder.folders.copy' })}
          </Button>
        )}
      </header>
      {deck === null && <p role="alert">{gt('This deck link is invalid or incomplete.', { $id: 'deckbuilder.share.invalid' })}</p>}
      {deck && (
        <Card>
          <CardContent className="space-y-4 pt-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <span className="font-medium tabular-nums text-foreground">{count}/60</span>
              {deck.groups.map(group => <span key={group.title}>{group.title}</span>)}
            </div>
            <div className={deckGrid} aria-busy={!artwork}>
              {cards.map(({ name, quantity }, index) => {
                if (!artwork) return <div key={index} className="aspect-[5/7] animate-pulse rounded-md bg-muted" />;
                const match = name.match(/ (\S+) (\S+)$/);
                const card = match ? artwork.get(printing(match[1], match[2])) : undefined;
                const src = card && buildImageUrl(card.imageUrlHiRes, card.imageUrl);
                return (
                  <button key={index} type="button" disabled={!src} title={name}
                    aria-label={quantity + ' × ' + name}
                    className="rounded-md enabled:cursor-zoom-in enabled:hover:ring-2 enabled:hover:ring-primary"
                    onClick={() => card && setPreview(card)}>
                    <DeckCardTile entry={{ ...(card || { name }), qty: quantity }} />
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
      <Dialog open={!!preview} onOpenChange={open => { if (!open) setPreview(null); }}>
        {preview && (
          <DialogContent aria-describedby={undefined} className="max-w-md p-3">
            <DialogTitle className="pr-8">{preview.name}</DialogTitle>
            <LocalizedCardImage card={preview} src={buildImageUrl(preview.imageUrlHiRes, preview.imageUrl)}
              alt={preview.name} className="max-h-[75vh] w-full object-contain" />
          </DialogContent>
        )}
      </Dialog>
    </article>
  );
}
