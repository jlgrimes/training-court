'use client';

import { useEffect, useRef, useState } from 'react';
import { T, useGT, useLocale } from 'gt-react';
import { Check, Loader2 } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { GameId } from '@/lib/game-preferences';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import type { AwardEdits } from './useCardSettings';
import { fetchSeason } from './fetch-season';
import { useWalletLabels } from './labels';
import { PeriodPicker, selectStyle } from './PeriodPicker';
import { metricsFor, seasonFor, shown, tieRuleFor, type CardSettings } from './season';

type Scan = { id: string; name: string; imageUrl?: string; imageUrlHiRes?: string };

async function findScans(url: string): Promise<Scan[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Card search failed');
  const { cards } = await response.json();
  return cards.filter((card: Scan) => card.imageUrlHiRes || card.imageUrl);
}

function ArtworkThumbnail({ src, alt }: { src: string; alt: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  return (
    <>
      {status === 'loading' && <Skeleton aria-hidden className="absolute inset-0 motion-reduce:animate-none" />}
      <img src={src} alt={alt} loading="lazy"
        className={`absolute inset-0 h-full w-full rounded object-contain transition-opacity duration-200 motion-reduce:transition-none ${status === 'loading' ? 'opacity-0' : 'opacity-100'}`}
        onLoad={() => setStatus('ready')} onError={() => setStatus('failed')} />
    </>
  );
}

function ArtworkPicker({ value, onChange }: { value?: string; onChange: (url?: string) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const { data, isLoading, error, mutate } = useSWR(
    search ? '/api/ptcg/cards/search?limit=32&query=' + encodeURIComponent(search) : null,
    findScans, { revalidateOnFocus: false },
  );
  useEffect(() => {
    if (search) form.current?.scrollIntoView({ block: 'nearest' });
  }, [search]);
  return (
    <form ref={form} className="space-y-2 pt-2" onSubmit={e => { e.preventDefault(); setSearch(query.trim()); }}>
      <div className="flex gap-2">
        <Input aria-labelledby="wallet-artwork" className="min-w-0 flex-1" value={query} onChange={e => setQuery(e.target.value)} />
        <Button variant="outline" className="self-end" disabled={!query.trim()}>
          <T id="wallet.search">Search</T>
        </Button>
      </div>
      {error && <Button type="button" variant="link" onClick={() => mutate()}><T id="wallet.retry">Retry loading results</T></Button>}
      {data?.length === 0 && <p className="text-sm"><T id="wallet.empty">No cards found</T></p>}
      {(isLoading || !!data?.length) && (
        <div key={search} aria-busy={isLoading} className="grid h-48 grid-cols-4 content-start gap-2 overflow-y-auto">
          {isLoading ? Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} aria-hidden className="aspect-[5/7] w-full motion-reduce:animate-none" />
          )) : data?.map(scan => {
            const url = scan.imageUrlHiRes || scan.imageUrl;
            if (!url) return null;
            return (
              <button key={scan.id} type="button" className="relative aspect-[5/7] w-full overflow-hidden rounded-md border-2 border-transparent aria-pressed:border-primary"
                aria-pressed={value === url} onClick={() => onChange(url)}>
                <ArtworkThumbnail key={scan.imageUrl || url} src={scan.imageUrl || url} alt={scan.name + ' ' + scan.id} />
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


export function CardEditor({ game, settings, today, userId, onSave }: {
  game: GameId;
  settings: CardSettings;
  today: string;
  userId: string;
  onSave: (settings: CardSettings, edits: AwardEdits) => void;
}) {
  const gt = useGT();
  const locale = useLocale();
  const { games, metrics, gamesPlayed, matches } = useWalletLabels();
  const [draft, setDraft] = useState(settings);
  const [entries, setEntries] = useState<AwardEdits>({});
  const [failed, setFailed] = useState(false);
  const { start, end } = seasonFor(game, today, draft.period);
  const valid = !!start && !!end && start <= end;
  const { data: events, error, mutate } = useSWR(
    valid ? ['season', userId, game, today, start, end] : null,
    () => fetchSeason(userId, game, today, draft.period),
  );
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const date = (value: string) => dates.format(new Date(value.slice(0, 10)));
  const isTcg = game === 'pokemon-tcg';
  const fromLogs = isTcg && draft.source === 'logs';
  const showResults = shown(game, draft, 'record') || shown(game, draft, 'winRate');
  const update = (patch: Partial<CardSettings>) => setDraft(prev => ({ ...prev, ...patch }));

  function revealSection(event: React.SyntheticEvent<HTMLDetailsElement>) {
    if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' });
  }

  function save() {
    try {
      onSave(draft, entries);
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
      <ScrollArea className="min-h-0 flex-1 text-sm [&_[data-radix-scroll-area-viewport]]:overscroll-contain [&_[data-radix-scroll-area-viewport]>div]:!block">
        <form className="px-5" id="wallet-settings" onSubmit={event => { event.preventDefault(); save(); }}>
          <div className="space-y-3 border-b py-4">
            <PeriodPicker game={game} today={today} settings={draft} onChange={update} />
          </div>
          <div className="space-y-3 border-b py-4">
            {metricsFor(game).map(metric => (
              <div key={metric} className="flex items-center justify-between gap-2">
                <label htmlFor={'show-' + metric} className="flex-1 cursor-pointer">
                  {metrics[metric]}
                </label>
                <Switch id={'show-' + metric} checked={shown(game, draft, metric)}
                  onCheckedChange={value => update({ visible: { ...draft.visible, [metric]: value } })} />
              </div>
            ))}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="show-last-ten" className="flex-1 cursor-pointer">
                <T id="wallet.compare">Last 10 vs. overall win rate</T>
              </label>
              <Switch id="show-last-ten" checked={!!draft.lastTen && shown(game, draft, 'winRate')}
                onCheckedChange={value => update({
                  lastTen: value,
                  ...(value && { visible: { ...draft.visible, winRate: true } }),
                })} />
            </div>
            {isTcg && showResults && (
              <div role="group" aria-label={gt('Results from', { $id: 'wallet.resultsFrom' })} className="space-y-1">
                <span className="text-sm font-medium"><T id="wallet.resultsFrom">Results from</T></span>
                <div className="flex rounded-lg bg-muted p-1">
                  {(['tournaments', 'logs'] as const).map(source => (
                    <Button key={source} type="button" size="sm" variant="ghost"
                      className="h-auto min-h-8 flex-1 whitespace-normal px-1 text-xs text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
                      aria-pressed={(draft.source ?? 'tournaments') === source} onClick={() => update({ source })}>
                      {source === 'logs' ? gt('Battle logs', { $id: 'sidebar.tcg.battleLogs' }) : metrics.tournaments}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {showResults && !fromLogs && (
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
            {isTcg && shown(game, draft, 'winRate') && (
              <label className="block font-medium">
                <T id="wallet.tieRule">Ties in win rate</T>
                <select id="tie-rule" className={selectStyle} value={tieRuleFor(game, draft)}
                  onChange={e => update({ tieRule: e.target.value as CardSettings['tieRule'], useMatchPoints: undefined })}>
                  <option value="zero">{gt('Count ties as losses', { $id: 'wallet.zero' })}</option>
                  <option value="ignore">{gt('Ignore ties', { $id: 'wallet.ignore' })}</option>
                  <option value="third">{gt('Count as ⅓ win', { $id: 'wallet.third' })}</option>
                  <option value="half">{gt('Count as ½ win', { $id: 'wallet.half' })}</option>
                </select>
              </label>
            )}
          </div>
          <details onToggle={revealSection} className="border-b py-3">
            <summary className="cursor-pointer font-medium"><T id="wallet.awards">Tournament awards</T></summary>
            {error ? <Button type="button" variant="link" onClick={() => mutate()}><T id="wallet.retry">Retry loading results</T></Button>
              : !events ? valid && <Loader2 className="mt-2 animate-spin" size={18} />
              : !events.length ? <p className="pt-2 text-muted-foreground"><T id="wallet.noEvents">No tournaments in this period yet.</T></p>
              : <table className="mt-3 w-full table-fixed text-left">
                <thead><tr><th>{metrics.tournaments}</th>{isTcg && <th className="w-16">CP</th>}<th className="w-20">USD</th></tr></thead>
                <tbody>{events.map(event => {
                  const id = event.id;
                  const award = settings.awards?.[id];
                  const title = event.name + ' ' + date(event.date_from);
                  return <tr key={id} className="border-t">
                    <td className="break-words py-2 pr-1">{event.name}<div className="text-xs text-muted-foreground">{date(event.date_from)}</div></td>
                    {(['points', 'usd'] as const).map(field => {
                      const points = field === 'points';
                      if (points && !isTcg) return null;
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
        <details onToggle={revealSection} className="px-5 py-3">
          <summary id="wallet-artwork" className="cursor-pointer font-medium"><T id="wallet.art">Card artwork</T></summary>
          <ArtworkPicker value={draft.artwork} onChange={artwork => update({ artwork })} />
        </details>
      </ScrollArea>
      <div className="border-t px-5 py-3">
        {failed && <p role="alert" className="text-sm text-destructive"><T id="wallet.saveError">Could not save in this browser.</T></p>}
        <Button type="submit" form="wallet-settings" disabled={!valid} className="w-full"><T id="battleLogs.notes.save">Save</T></Button>
      </div>
    </DialogContent>
  );
}
