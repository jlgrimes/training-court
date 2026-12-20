'use client';

import { useState } from 'react';
import { T } from 'gt-react';
import { Check, Loader2 } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { GameId } from '@/lib/game-preferences';
import type { CardSettings, SeasonEvent } from './season';

type Scan = { id: string; name: string; imageUrl?: string; imageUrlHiRes?: string };

async function findScans(url: string): Promise<Scan[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Card search failed');
  const { cards } = await response.json();
  return cards.filter((card: Scan) => card.imageUrlHiRes || card.imageUrl);
}

function ArtworkPicker({ value, onChange }: { value?: string; onChange: (url?: string) => void }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const { data, isLoading, error, mutate } = useSWR(
    search ? '/api/ptcg/cards/search?limit=32&query=' + encodeURIComponent(search) : null,
    findScans, { revalidateOnFocus: false },
  );
  return (
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); setSearch(query.trim()); }}>
      <div className="flex gap-2">
        <label className="min-w-0 flex-1 text-sm font-medium">
          <T id="wallet.art">Card artwork</T>
          <Input value={query} onChange={e => setQuery(e.target.value)} className="mt-1" />
        </label>
        <Button variant="outline" className="self-end" disabled={!query.trim()}>
          <T id="wallet.search">Search</T>
        </Button>
      </div>
      {isLoading && <Loader2 size={18} className="animate-spin" />}
      {error && <Button type="button" variant="link" onClick={() => mutate()}><T id="wallet.retry">Retry loading results</T></Button>}
      {data?.length === 0 && <p className="text-sm"><T id="wallet.empty">No cards found</T></p>}
      {data && data.length > 0 && (
        <div className="grid max-h-48 grid-cols-4 gap-1 overflow-y-auto">
          {data.map(scan => {
            const url = scan.imageUrlHiRes || scan.imageUrl;
            return (
              <button key={scan.id} type="button" className="relative rounded-md border-2 border-transparent aria-pressed:border-primary"
                aria-pressed={value === url} onClick={() => onChange(url)}>
                <img src={scan.imageUrl || url} alt={scan.name + ' ' + scan.id} loading="lazy" />
                {value === url && <Check className="absolute right-1 top-1 rounded-full bg-primary p-1 text-primary-foreground" />}
              </button>
            );
          })}
        </div>
      )}
      {value && <Button variant="link" size="sm" type="button" onClick={() => onChange()}>
        <T id="wallet.reset">Reset artwork</T>
      </Button>}
    </form>
  );
}

export function CardEditor({ game, settings, events, onSave }: {
  game: GameId;
  settings: CardSettings;
  events?: SeasonEvent[];
  onSave: (settings: CardSettings) => void;
}) {
  const [artwork, setArtwork] = useState(settings.artwork);
  const [failed, setFailed] = useState(false);
  const isTcg = game === 'pokemon-tcg';

  return (
    <DialogContent className="max-h-[90dvh] w-[94vw] max-w-md overflow-y-auto rounded-xl p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle><T id="wallet.edit">Edit card</T></DialogTitle>
        <DialogDescription><T id="wallet.local">Artwork and awards are saved only in this browser.</T></DialogDescription>
      </DialogHeader>
      <ArtworkPicker value={artwork} onChange={setArtwork} />
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const awards = { ...settings.awards };
        for (const event of events ?? []) {
          const points = fields.get('cp-' + event.id);
          const prize = fields.get('usd-' + event.id);
          if (!points && !prize) delete awards[event.id];
          else awards[event.id] = {
            points: points ? Number(points) : undefined,
            cents: prize ? Math.round(Number(prize) * 100) : undefined,
          };
        }
        try {
          onSave({ artwork, awards });
        } catch {
          setFailed(true);
        }
      }}>
        {events?.length === 0 && <p className="text-sm text-muted-foreground">
          <T id="wallet.noEvents">No tournaments in this period yet.</T>
        </p>}
        {events && events.length > 0 && (
          <div className="max-h-[36dvh] overflow-auto text-sm">
            <table className="w-full table-fixed text-left">
              <thead className="sticky top-0 bg-background">
                <tr><th><T id="sidebar.tournaments">Tournaments</T></th>
                  {isTcg && <th className="w-16">CP</th>}
                  <th className="w-24">USD</th>
                </tr>
              </thead>
              <tbody>
                {events.map(event => {
                  const award = settings.awards?.[event.id];
                  const title = event.name + ' ' + event.date_from.slice(0, 10);
                  return (
                    <tr key={event.id} className="border-t">
                      <td className="break-words py-2 pr-1">{event.name}<div className="text-xs text-muted-foreground">{event.date_from.slice(0, 10)}</div></td>
                      {isTcg && <td className="pr-1"><Input className="px-1 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" type="number" min="0" max="9999" step="1" inputMode="numeric"
                        aria-label={title + ' CP'} name={'cp-' + event.id} defaultValue={award?.points} /></td>}
                      <td><Input className="px-1 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" type="number" min="0" max="9999999" step="0.01" inputMode="decimal"
                        aria-label={title + ' USD'} name={'usd-' + event.id} defaultValue={award?.cents == null ? '' : award.cents / 100} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {failed && <p role="alert" className="text-sm text-destructive"><T id="wallet.saveError">Could not save in this browser.</T></p>}
        <Button className="w-full"><T id="battleLogs.notes.save">Save</T></Button>
      </form>
    </DialogContent>
  );
}
