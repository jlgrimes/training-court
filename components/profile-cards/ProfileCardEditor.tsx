'use client';

import { useRef, useState } from 'react';
import { T, useGT, useLocale } from 'gt-react';
import { Loader2 } from 'lucide-react';
import useSWR, { useSWRConfig } from 'swr';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { GameId } from '@/lib/game-preferences';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CardSearch, type CardScan } from '@/components/ptcg/CardSearch';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';
import { buildImageUrl } from '@/components/ptcg/deckbuilder/DeckCardTile';
import { Switch } from '@/components/ui/switch';
import { refreshProfileTotals, saveTournament, type AwardEdits, type Awards } from './tournamentAwards';
import { fetchSeason } from './fetch-season';
import { useProfileCardLabels } from './labels';
import { PeriodPicker, segmentStyle } from './PeriodPicker';
import { metricsFor, seasonFor, shown, tieRuleFor, type CardSettings } from './season';

function revealSection(event: React.AnimationEvent<HTMLDivElement>) {
  if (event.target === event.currentTarget && event.currentTarget.dataset.state === 'open') {
    event.currentTarget.scrollIntoView({ block: 'nearest' });
  }
}

function ArtworkPicker({ value, onChange }: { value?: string; onChange: (scan?: CardScan) => void }) {
  const [preview, setPreview] = useState<CardScan>();
  const gt = useGT();
  return (
    <div className="space-y-2 pt-2">
      <CardSearch mode="artwork" selected={value} onSelect={onChange} onPreview={setPreview} />
      {value && <Button variant="link" size="sm" type="button" onClick={() => onChange()}>
        <T id="profileCard.reset">Reset artwork</T>
      </Button>}
      {preview && <Dialog open onOpenChange={open => { if (!open) setPreview(undefined); }}>
        <DialogContent aria-describedby={undefined} closeLabel={gt('Close', { $id: 'common.close' })}>
          <DialogTitle>{preview.name}</DialogTitle>
          <LocalizedCardImage card={preview} src={buildImageUrl(preview.imageUrlHiRes, preview.imageUrl)}
            alt={preview.name} className="mx-auto max-h-[65dvh] object-contain" />
          <Button type="button" onClick={() => { onChange(preview); setPreview(undefined); }}>
            <T id="cardSearch.useArtwork">Use artwork</T>
          </Button>
        </DialogContent>
      </Dialog>}
    </div>
  );
}

export function ProfileCardEditor({ game, settings, today, userId, onSave }: {
  game: GameId;
  settings: CardSettings;
  today: string;
  userId: string;
  onSave: (settings: CardSettings) => Promise<void>;
}) {
  const gt = useGT();
  const locale = useLocale();
  const { games, metrics, gamesPlayed, matches } = useProfileCardLabels();
  const [changes, setChanges] = useState<CardSettings>({});
  const draft = { ...settings, ...changes };
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const originals = useRef<Record<string, Awards>>({});
  const [entries, setEntries] = useState<AwardEdits>({});
  const [failed, setFailed] = useState(false);
  const { start, end } = seasonFor(game, today, draft.period);
  const valid = !!start && !!end && start <= end;
  const { mutate: updateCache } = useSWRConfig();
  const { data: events, error, mutate } = useSWR(
    expanded && valid ? ['season-awards', userId, game, today, start, end] : null,
    () => fetchSeason(userId, game, today, draft.period),
  );
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const date = (value: string) => dates.format(new Date(value.slice(0, 10)));
  const metricsForGame = metricsFor(game);
  const hasCP = metricsForGame.includes('cp');
  const isTcg = game === 'pokemon-tcg';
  const fromLogs = isTcg && draft.source === 'logs';
  const showRates = shown(game, draft, 'winRate');
  const showResults = shown(game, draft, 'record') || showRates;
  const update = (patch: Partial<CardSettings>) => setChanges(prev => ({ ...prev, ...patch }));

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const edits = Object.entries(entries);
      try {
        for (const [id, edit] of edits) {
          await saveTournament(updateCache, game, userId, id, edit, originals.current[id]);
          delete originals.current[id];
          setEntries(prev => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      } finally {
        if (edits.length) await refreshProfileTotals(updateCache, userId, game);
      }
      await onSave(changes);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <DialogContent aria-describedby={undefined} closeLabel={gt('Close', { $id: 'common.close' })} className="flex h-[45rem] max-h-[90dvh] w-[94vw] max-w-[30.8rem] flex-col gap-0 overflow-hidden rounded-xl p-0">
      <DialogHeader className="border-b pl-5 pr-9 py-4 text-left">
        <DialogTitle>{games[game]}</DialogTitle>
      </DialogHeader>
      <ScrollArea className="min-h-0 flex-1 text-sm [&_[data-radix-scroll-area-viewport]]:overscroll-contain [&_[data-radix-scroll-area-viewport]>div]:!block">
        <form className="px-5" id="profile-card-settings" onSubmit={event => { event.preventDefault(); save(); }}>
          <div className="space-y-3 border-b py-4">
            <PeriodPicker game={game} today={today} settings={draft} onChange={update} />
          </div>
          <div className="space-y-3 border-b py-4">
            {metricsForGame.map(metric => (
              <div key={metric} className="flex items-center justify-between gap-2">
                <Label htmlFor={'show-' + metric} className="flex-1 cursor-pointer">
                  {metrics[metric]}
                </Label>
                <Switch id={'show-' + metric} checked={shown(game, draft, metric)}
                  onCheckedChange={value => update({ visible: { ...draft.visible, [metric]: value } })} />
              </div>
            ))}
            {isTcg && showResults && (
              <div role="group" aria-labelledby="profile-card-results-from" className="space-y-3 border-t pt-3">
                <div id="profile-card-results-from" className="text-sm font-medium">
                  <T id="profileCard.resultsFrom">Results from</T>
                </div>
                {(['tournaments', 'logs'] as const).map(source => {
                  const selected = draft.source ?? 'tournaments';
                  const other = source === 'logs' ? 'tournaments' : 'logs';
                  return (
                    <div key={source} className="flex items-center justify-between gap-2">
                      <Label htmlFor={'source-' + source} className="flex-1">
                        {source === 'logs' ? gt('Battle logs', { $id: 'sidebar.tcg.battleLogs' }) : metrics.tournaments}
                      </Label>
                      <Switch id={'source-' + source} checked={selected !== other}
                        disabled={selected === source}
                        onCheckedChange={enabled => update({ source: enabled ? 'both' : other })} />
                    </div>
                  );
                })}
              </div>
            )}
            {showResults && !fromLogs && (
              <ToggleGroup type="single" aria-label={metrics.record} className="rounded-lg bg-muted p-1"
                value={draft.individual ? 'games' : 'matches'}
                onValueChange={value => { if (value) update({ individual: value === 'games' }); }}>
                <ToggleGroupItem value="matches" className={segmentStyle}>{matches}</ToggleGroupItem>
                <ToggleGroupItem value="games" className={segmentStyle}>{gamesPlayed}</ToggleGroupItem>
              </ToggleGroup>
            )}
            {isTcg && showRates && (
              <div className="space-y-1.5">
                <Label htmlFor="tie-rule"><T id="profileCard.tieRule">Ties in win rate</T></Label>
                <Select value={tieRuleFor(game, draft)}
                  onValueChange={tieRule => update({ tieRule: tieRule as CardSettings['tieRule'], useMatchPoints: undefined })}>
                  <SelectTrigger id="tie-rule"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="zero">{gt('Count ties as losses', { $id: 'profileCard.zero' })}</SelectItem>
                    <SelectItem value="ignore">{gt('Ignore ties', { $id: 'profileCard.ignore' })}</SelectItem>
                    <SelectItem value="third">{gt('Count as ⅓ win', { $id: 'profileCard.third' })}</SelectItem>
                    <SelectItem value="half">{gt('Count as ½ win', { $id: 'profileCard.half' })}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </form>
        <Accordion type="multiple" className="px-5" onValueChange={sections => setExpanded(sections.includes('awards'))}>
          <AccordionItem value="awards">
            <AccordionTrigger className="py-3"><T id="profileCard.awards">Tournament awards</T></AccordionTrigger>
            <AccordionContent onAnimationEnd={revealSection}>
              {error ? <Button type="button" variant="link" onClick={() => mutate()}><T id="profileCard.retry">Retry loading results</T></Button>
                : !events ? valid && <Loader2 className="mt-2 animate-spin" size={18} />
                : !events.length ? <p className="pt-2 text-muted-foreground"><T id="profileCard.noEvents">No tournaments in this period yet.</T></p>
                : <Table className="table-fixed">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="h-8 px-0"><span className="sr-only">{metrics.tournaments}</span></TableHead>
                      {hasCP && <TableHead className="h-8 w-16 px-1">CP</TableHead>}
                      <TableHead className="h-8 w-20 px-1">USD</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>{events.map(event => {
                    const id = event.id;
                    const title = event.name + ' ' + date(event.date_from);
                    return <TableRow key={id}>
                      <TableCell className="break-words py-2 pl-0 pr-1">{event.name}<div className="text-xs text-muted-foreground">{date(event.date_from)}</div></TableCell>
                      {(['points', 'usd'] as const).map(field => {
                        const points = field === 'points';
                        if (points && !hasCP) return null;
                        const initial = points ? event.championship_points : event.money_earned;
                        return <TableCell key={field} className="px-1">
                          <Input form="profile-card-settings" className="px-1 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                            type="number" disabled={saving} min="0" max={points ? 9999 : 9999999} step={points ? 1 : 0.01}
                            inputMode={points ? 'numeric' : 'decimal'} aria-label={title + (points ? ' CP' : ' USD')}
                            name={(points ? 'cp-' : 'usd-') + id} value={entries[id]?.[field] ?? initial ?? ''}
                            onChange={e => {
                              const value = e.target.value;
                              if (!e.target.validity.valid) return;
                              originals.current[id] ??= event;
                              setEntries(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
                            }} />
                        </TableCell>;
                      })}
                    </TableRow>;
                  })}</TableBody>
                </Table>}
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="artwork" className="-mx-1 border-b-0">
            <AccordionTrigger className="px-1 py-3">
              <span id="profile-card-artwork"><T id="profileCard.art">Profile card artwork</T></span>
            </AccordionTrigger>
            <AccordionContent className="px-1" onAnimationEnd={revealSection}>
              <ArtworkPicker value={draft.artwork} onChange={scan => update({
                artwork: scan && buildImageUrl(scan.imageUrlHiRes, scan.imageUrl),
                artworkCard: scan && { id: scan.id, name: scan.name, metadata: scan.metadata },
              })} />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </ScrollArea>
      <div className="border-t px-5 py-3">
        {failed && <p role="alert" className="text-sm text-destructive"><T id="profileCard.saveError">Could not save changes. Please try again.</T></p>}
        <Button type="submit" form="profile-card-settings" disabled={!valid || saving} className="w-full"><T id="battleLogs.notes.save">Save</T></Button>
      </div>
    </DialogContent>
  );
}
