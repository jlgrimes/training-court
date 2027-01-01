'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import useSWRInfinite from 'swr/infinite';
import { Check, Search } from 'lucide-react';
import { T, useGT } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import type { DeckbuilderCatalogCard } from '@/lib/server/ptcg-card-catalog';
import type { GameId } from '@/lib/game-preferences';
import { CardLanguageContext } from '@/components/ptcg/card-language-context';
import { cardProviders, type CardScan } from './providers';

type Actions<C> = { onSelect: (card: C) => void; onPreview: (card: C) => void };
type SearchProps =
  | ({ game: 'pokemon-tcg'; mode?: 'deck' } & Actions<DeckbuilderCatalogCard>)
  | ({ game: GameId; mode: 'artwork'; selected?: string } & Actions<CardScan>);

export function CardSearch(props: SearchProps) {
  return <SearchForm key={props.game} {...props} />;
}

function SearchForm(props: SearchProps) {
  const gt = useGT();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const artwork = props.mode === 'artwork';

  return (
    <>
      <form className="flex gap-2" onSubmit={event => {
        event.preventDefault();
        setSubmitted(query.trim());
      }}>
        <Input id={artwork ? 'artwork-search' : 'card-search'} type="search"
          className="min-w-0 flex-1" value={query}
          aria-label={gt('Search cards', { $id: 'cardSearch.action' })}
          placeholder={gt('Search by name', { $id: 'cardSearch.placeholder' })}
          onChange={event => {
            setQuery(event.target.value);
            setSubmitted('');
          }} />
        <Button type="submit" variant="outline" size="icon"
          aria-label={gt('Search cards', { $id: 'cardSearch.action' })}>
          <Search className="h-4 w-4" />
        </Button>
      </form>
      {props.mode === 'artwork'
        ? <Results<CardScan> key={submitted} {...props} query={submitted} />
        : submitted && <Results<DeckbuilderCatalogCard> key={submitted} {...props} query={submitted} />}
    </>
  );
}

type Page<C> = { cards: C[]; totalMatched: number };

async function fetchPage<C>(url: string): Promise<Page<C>> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Card search failed');
  return response.json();
}

function Results<C extends CardScan>({ game, mode, query, selected, onSelect, onPreview }: Actions<C> & {
  game: GameId; mode?: SearchProps['mode']; query: string; selected?: string;
}) {
  const artwork = mode === 'artwork';
  const language = useContext(CardLanguageContext);
  const { searchUrl, Image, imageUrl } = cardProviders[game];
  const limit = artwork ? 30 : 60;
  const more = useRef<HTMLButtonElement>(null);
  const { data, size, setSize, isValidating, error, mutate } = useSWRInfinite<Page<C>>(
    (index, previous) => {
      const offset = index * limit;
      if (previous && (!previous.cards.length || offset >= previous.totalMatched)) return null;
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (query) params.set('query', query);
      return searchUrl(params, artwork, language);
    },
    fetchPage<C>,
    { revalidateFirstPage: false, revalidateOnFocus: false, dedupingInterval: 300_000 },
  );
  const cards = data?.flatMap(page => page.cards) ?? [];
  const hasMore = !!data?.length && cards.length < data[0].totalMatched && cards.length > 0;
  const loading = !error && (!data || size > data.length);

  useEffect(() => {
    const target = more.current;
    if (!target || !hasMore || loading || isValidating || error || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void setSize(size + 1);
      }
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, isValidating, error, setSize, size]);

  return (
    <ScrollArea className={artwork ? 'h-48' : 'min-h-0 flex-1'}>
      <div aria-busy={loading} className={artwork
        ? 'grid grid-cols-4 gap-2 p-1 pr-3'
        : 'grid gap-3 p-1 pr-3 sm:grid-cols-2 xl:grid-cols-3'}>
        {cards.map(card => {
          const src = imageUrl(card);
          const chosen = artwork && !!src && selected === src;
          return (
            <Button key={card.id} type="button" variant="ghost"
              aria-pressed={artwork ? chosen : undefined}
              aria-label={artwork ? card.name + ' ' + card.id : card.name}
              className="relative h-auto w-full min-w-0 aspect-[5/7] p-0 rounded-md transition-transform hover:scale-[1.03] active:scale-95 aria-pressed:ring-2 aria-pressed:ring-primary"
              onClick={() => onSelect(card)}
              onContextMenu={event => { event.preventDefault(); onPreview(card); }}
              onKeyDown={event => {
                if (event.key === ' ') { event.preventDefault(); onPreview(card); }
              }}>
              {src && <Image card={card} src={artwork ? card.imageUrl || src : src}
                alt={card.name} className="absolute inset-0 h-full w-full rounded object-contain bg-muted" loading="lazy" />}
              {chosen && <Check className="absolute right-1 top-1 rounded-full bg-primary p-1 text-primary-foreground" />}
            </Button>
          );
        })}
        {loading && Array.from({ length: 8 }, (_, index) =>
          <Skeleton key={index} aria-hidden className="aspect-[5/7] w-full motion-reduce:animate-none" />)}
      </div>
      {error ? <Button type="button" variant="link" onClick={() => void mutate()}>
        <T id="profileCard.retry">Retry loading results</T>
      </Button> : hasMore && !loading ? (
        <Button ref={more} type="button" variant="ghost" className="w-full" onClick={() => void setSize(size + 1)}>
          <T id="common.loadMore">Load more</T>
        </Button>
      ) : !loading && !cards.length && <p className="text-sm text-muted-foreground"><T id="profileCard.empty">No cards found</T></p>}
    </ScrollArea>
  );
}
