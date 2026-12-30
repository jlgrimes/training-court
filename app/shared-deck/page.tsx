'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { useGT } from 'gt-react';
import { parseSharedDeck } from '@/components/ptcg/deckbuilder/sharedDeck';
import { DeckEditorView, type DeckEntry } from '@/components/ptcg/deckbuilder/DeckbuilderClient';
import { Header } from '@/components/ui/header';
import { Skeleton } from '@/components/ui/skeleton';
import { toPtcgLivePrinting } from '@/lib/ptcg/ptcg-live-printing';
import { useToast } from '@/components/ui/use-toast';

function printing(code: string, number: string) {
  const live = toPtcgLivePrinting(code.toUpperCase(), number);
  return live.setCode + ' ' + live.number.toUpperCase().replace(/^0+(?=\d)/, '');
}

function indexArtwork(entries: DeckEntry[]) {
  const byPrinting = new Map<string, DeckEntry>();
  for (const entry of entries) {
    const { setCode, setId, number } = entry.metadata ?? {};
    if (!number) continue;
    for (const code of [setCode, setId]) {
      if (code) byPrinting.set(printing(code, number), entry);
    }
  }
  return byPrinting;
}

async function ownsDeck(deckId: string) {
  try {
    const supabase = createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return false;

    const result = await supabase.from('decklists')
      .select('id')
      .eq('id', deckId)
      .eq('user_id', user.id)
      .eq('game', 'pokemon-tcg')
      .maybeSingle();
    return !result.error && result.data?.id === deckId;
  } catch {
    return false;
  }
}

export default function SharedDeckPage() {
  const { replace } = useRouter();
  const gt = useGT();
  const { toast } = useToast();
  const [deck, setDeck] = useState<ReturnType<typeof parseSharedDeck>>();

  const [artwork, setArtwork] = useState<Map<string, DeckEntry>>();

  useEffect(() => {
    function readLink() {
      setArtwork(undefined);
      setDeck(parseSharedDeck(window.location.hash));
    }
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  useEffect(() => {
    if (!deck) return;
    const controller = new AbortController();
    async function openDeck(text: string, deckId?: string) {
      if (deckId && await ownsDeck(deckId)) {
        if (!controller.signal.aborted) replace('/ptcg/deckbuilder/' + deckId);
        return;
      }
      if (controller.signal.aborted) return;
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
    void openDeck(deck.text, deck.deckId);
    return () => controller.abort();
  }, [deck, replace]);

  async function copy() {
    if (!deck) return;
    try {
      await navigator.clipboard.writeText(deck.text);
      toast({ title: gt('Decklist copied', { $id: 'deckbuilder.share.copied' }) });
    } catch {
      toast({ title: gt('Could not copy to clipboard', { $id: 'deckbuilder.share.error' }), variant: 'destructive' });
    }
  }

  const title = gt('Shared deck', { $id: 'deckbuilder.share.title' });
  const entries = deck?.groups.flatMap(group => group.cards).map(({ name, quantity }, index) => {
    const match = name.match(/ (\S+) (\S+)$/);
    const card = match ? artwork?.get(printing(match[1], match[2])) : undefined;
    return {
      ...(card ?? { name, localId: '' }),
      id: card?.id ?? 'missing-' + index,
      qty: quantity,
    };
  });

  return (
    <>
      <Header>{title}</Header>
      {deck === null ? (
        <p role="alert">{gt('This deck link is invalid or incomplete.', { $id: 'deckbuilder.share.invalid' })}</p>
      ) : deck && entries && artwork ? (
        <DeckEditorView key={deck.text} deckName={title} deckEntries={entries} onExport={copy} />
      ) : (
        <Skeleton className="h-96 w-full" />
      )}
    </>
  );
}
