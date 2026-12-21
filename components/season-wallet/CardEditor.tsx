'use client';

import { useState } from 'react';
import { T, useGT, useLocale } from 'gt-react';
import { Check, Loader2 } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { GameId } from '@/lib/game-preferences';
import { Switch } from '@/components/ui/switch';
import { fetchSeason } from './fetch-season';
import { useWalletLabels } from './labels';
import { metricsFor, seasonFor, seasonYear, shown, type CardSettings } from './season';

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
    <form className="space-y-2 pt-2" onSubmit={e => { e.preventDefault(); setSearch(query.trim()); }}>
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

const selectStyle = 'mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm font-normal';
type Entry = { points?: string; usd?: string };

export function CardEditor({ game, settings, today, userId, onSave }: {
  game: GameId;
  settings: CardSettings;
  today: string;
  userId: string;
  onSave: (settings: CardSettings) => void;
}) {
  const gt = useGT();
  const locale = useLocale();
  const { games, metrics, gamesPlayed, matches } = useWalletLabels();
  const [draft, setDraft] = useState(settings);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [failed, setFailed] = useState(false);
  const year = seasonYear(game, today);
  const custom = typeof draft.period === 'object';
  const { start, end } = seasonFor(game, today, draft.period);
  const valid = !!start && !!end && start <= end;
  const { data: events, error, mutate } = useSWR(
    valid ? ['season', userId, game, today, start, end] : null,
    () => fetchSeason(userId, game, today, draft.period),
  );
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const date = (value: string) => dates.format(new Date(value.slice(0, 10)));
  const isTcg = game === 'pokemon-tcg';
  const cp = isTcg && draft.circuit !== 'tpc';
  const update = (patch: Partial<CardSettings>) => setDraft(prev => ({ ...prev, ...patch }));

  function revealSection(event: React.SyntheticEvent<HTMLDetailsElement>) {
    if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' });
  }

  function save() {
    const awards = { ...settings.awards };
    for (const [id, entry] of Object.entries(entries)) {
      const award = { ...awards[id] };
      if (entry.points !== undefined) award.points = entry.points ? Number(entry.points) : undefined;
      if (entry.usd !== undefined) award.cents = entry.usd ? Math.round(Number(entry.usd) * 100) : undefined;
      if (award.points == null && award.cents == null) delete awards[id];
      else awards[id] = award;
    }
    try {
      onSave({ ...draft, awards });
    } catch {
      setFailed(true);
    }
  }

  return (
    <DialogContent closeLabel={gt('Close', { $id: 'common.close' })} className="flex h-[45rem] max-h-[90dvh] w-[94vw] max-w-[30.8rem] flex-col gap-0 overflow-hidden rounded-xl p-0">
      <DialogHeader className="border-b pl-5 pr-9 py-4 text-left">
        <DialogTitle><T id="wallet.edit">Edit card</T> · {games[game]}</DialogTitle>
        <DialogDescription><T id="wallet.storage">Settings and awards are saved in this browser only.</T></DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] px-5 text-sm">
        <form id="wallet-settings" onSubmit={event => { event.preventDefault(); save(); }}>
          <div className="space-y-3 border-b py-4">
            <label className="block font-medium">
              <T id="wallet.period">Date range</T>
              <select className={selectStyle} value={custom ? 'custom' : String(draft.period ?? 'current')}
                onChange={e => {
                  const value = e.target.value;
                  update({ period: value === 'custom' ? { start, end } : value === 'current' ? value : Number(value) });
                }}>
                <option value="current">{gt('Current season', { $id: 'wallet.current' })} · {year}</option>
                {Array.from({ length: year - 1998 }, (_, i) => year - i).map(y => (
                  <option key={y} value={y}>{isTcg ? (y - 1) + ' – ' + y : y}</option>
                ))}
                <option value="custom">{gt('Custom dates', { $id: 'wallet.custom' })}</option>
              </select>
            </label>
            {custom ? <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0"><T id="wallet.start">Start</T>
                <Input className="mt-1 block min-w-0 px-1" type="date" required value={start} max={end}
                  onChange={e => update({ period: { start: e.target.value, end } })} />
              </label>
              <label className="min-w-0"><T id="wallet.end">End</T>
                <Input className="mt-1 block min-w-0 px-1" type="date" required value={end} min={start}
                  onChange={e => update({ period: { start, end: e.target.value } })} />
              </label>
            </div> : <p className="text-xs text-muted-foreground">{date(start)} – {date(end)}</p>}
            {isTcg && <label className="block font-medium">
              <T id="wallet.system">Rating system</T>
              <select className={selectStyle} value={draft.circuit ?? 'tpci'}
                onChange={e => update({ circuit: e.target.value === 'tpc' ? 'tpc' : 'tpci' })}>
                <option value="tpci">TPCi · {gt('International', { $id: 'wallet.world' })} · CP</option>
                <option value="tpc">TPC · {gt('Japan', { $id: 'wallet.japan' })} · {metrics.finish}</option>
              </select>
            </label>}
          </div>
          <fieldset className="space-y-3 border-b py-4">
            <legend className="float-left mb-3 w-full font-semibold"><T id="wallet.display">Show on card</T></legend>
            {metricsFor(game, draft).map(metric => (
              <div key={metric} className="clear-both flex items-center justify-between gap-2">
                <label htmlFor={'show-' + metric} className="flex-1 cursor-pointer">
                  {metrics[metric]}{metric === 'prizes' && ' (USD)'}
                </label>
                <Switch id={'show-' + metric} checked={shown(game, draft, metric)}
                  onCheckedChange={value => update({ visible: { ...draft.visible, [metric]: value } })} />
              </div>
            ))}
            {(shown(game, draft, 'record') || shown(game, draft, 'winRate')) && (
              <div role="group" aria-label={metrics.record} className="flex rounded-lg bg-muted p-1">
                {[false, true].map(individual => (
                  <Button key={String(individual)} type="button" size="sm" variant="ghost"
                    className="h-auto min-h-8 flex-1 whitespace-normal px-1 text-xs text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
                    aria-pressed={!!draft.individual === individual} onClick={() => update({ individual })}>
                    {individual ? gamesPlayed : matches}
                  </Button>
                ))}
              </div>
            )}
          </fieldset>
          <details onToggle={revealSection} className="border-b py-3">
            <summary className="cursor-pointer font-medium"><T id="wallet.awards">Tournament awards</T></summary>
            {error ? <Button type="button" variant="link" onClick={() => mutate()}><T id="wallet.retry">Retry loading results</T></Button>
              : !events ? valid && <Loader2 className="mt-2 animate-spin" size={18} />
              : !events.length ? <p className="pt-2 text-muted-foreground"><T id="wallet.noEvents">No tournaments in this period yet.</T></p>
              : <table className="mt-3 w-full table-fixed text-left">
                <thead><tr><th>{metrics.tournaments}</th>{cp && <th className="w-16">CP</th>}<th className="w-20">USD</th></tr></thead>
                <tbody>{events.map(event => {
                  const id = event.id;
                  const award = settings.awards?.[id];
                  const title = event.name + ' ' + date(event.date_from);
                  return <tr key={id} className="border-t">
                    <td className="break-words py-2 pr-1">{event.name}<div className="text-xs text-muted-foreground">{date(event.date_from)}</div></td>
                    {(['points', 'usd'] as const).map(field => {
                      const points = field === 'points';
                      if (points && !cp) return null;
                      const initial = points ? award?.points : award?.cents == null ? '' : award.cents / 100;
                      return <td key={field} className="pr-1">
                        <Input className="px-1 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                          type="number" min="0" max={points ? 9999 : 9999999} step={points ? 1 : 0.01}
                          inputMode={points ? 'numeric' : 'decimal'} aria-label={title + (points ? ' CP' : ' USD')}
                          name={(points ? 'cp-' : 'usd-') + id} value={entries[id]?.[field] ?? initial ?? ''}
                          onChange={e => {
                            const value = e.target.value;
                            if (e.target.validity.valid) setEntries(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
                          }} />
                      </td>;
                    })}
                  </tr>;
                })}</tbody>
              </table>}
          </details>
        </form>
        <details onToggle={revealSection} className="py-3">
          <summary className="cursor-pointer font-medium"><T id="wallet.art">Card artwork</T></summary>
          <ArtworkPicker value={draft.artwork} onChange={artwork => update({ artwork })} />
        </details>
      </div>
      <div className="border-t px-5 py-3">
        {failed && <p role="alert" className="text-sm text-destructive"><T id="wallet.saveError">Could not save in this browser.</T></p>}
        <Button type="submit" form="wallet-settings" disabled={!valid} className="w-full"><T id="battleLogs.notes.save">Save</T></Button>
      </div>
    </DialogContent>
  );
}
