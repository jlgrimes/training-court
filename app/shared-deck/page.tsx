'use client';

import { useEffect, useState } from 'react';
import { ClipboardCopy } from 'lucide-react';
import { useGT } from 'gt-react';
import { parseSharedDeck } from '@/components/ptcg/deckbuilder/sharedDeck';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

export default function SharedDeckPage() {
  const gt = useGT();
  const { toast } = useToast();
  const [deck, setDeck] = useState<ReturnType<typeof parseSharedDeck>>();

  useEffect(() => {
    function readLink() {
      setDeck(parseSharedDeck(window.location.hash));
    }
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  async function copy() {
    if (!deck) return;
    try {
      await navigator.clipboard.writeText(deck.text);
      toast({ title: gt('Decklist copied', { $id: 'deckbuilder.share.copied' }) });
    } catch {
      toast({ title: gt('Could not copy to clipboard', { $id: 'deckbuilder.share.error' }), variant: 'destructive' });
    }
  }

  return (
    <article className="mx-auto w-full max-w-2xl space-y-5 py-6">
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
      {deck?.groups.map(group => (
        <section key={group.title} className="overflow-hidden rounded-lg border">
          <h2 className="bg-muted px-4 py-2 text-sm font-semibold">{group.title}</h2>
          <ul className="divide-y">
            {group.cards.map((card, index) => (
              <li key={index} className="flex items-baseline gap-3 px-4 py-2">
                <span className="w-6 shrink-0 text-right font-medium tabular-nums text-muted-foreground">{card.quantity}</span>
                <span className="min-w-0 break-words">{card.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
