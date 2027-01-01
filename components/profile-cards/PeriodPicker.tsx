'use client';

import { useState } from 'react';
import { T, useGT, useLocale } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { GameId } from '@/lib/game-preferences';
import { FIRST_SEASON, seasonFor, seasonYear, switchPeriod, type PeriodSettings } from './season';

export const segmentStyle = 'h-auto min-h-8 flex-1 whitespace-normal px-1 text-xs text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm';

type PeriodProps = {
  game: GameId;
  today: string;
  settings: PeriodSettings;
  onChange: (value: PeriodSettings) => void;
};

export function PeriodPicker({ game, today, settings, onChange }: PeriodProps) {
  const gt = useGT();
  const locale = useLocale();
  const year = seasonYear(game, today);
  const { period } = settings;
  const custom = typeof period === 'object';
  const { start, end } = seasonFor(game, today, period);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const date = (value: string) => dates.format(new Date(value));
  return (
    <>
      <ToggleGroup type="single" value={custom ? 'dates' : 'season'}
        aria-label={gt('Date range', { $id: 'profileCard.period' })}
        className="rounded-lg bg-muted p-1"
        onValueChange={value => { if (value) onChange(switchPeriod(game, today, settings)); }}>
        <ToggleGroupItem value="season" className={segmentStyle}>
          <T id="profileCard.season">Season</T>
        </ToggleGroupItem>
        <ToggleGroupItem value="dates" className={segmentStyle}>
          <T id="profileCard.custom">Custom dates</T>
        </ToggleGroupItem>
      </ToggleGroup>
      {!custom && (
        <Select value={String(typeof period === 'number' ? period : year)}
          onValueChange={value => onChange({ period: Number(value) })}>
          <SelectTrigger aria-label={gt('Season', { $id: 'profileCard.season' })}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: year - FIRST_SEASON + 1 }, (_, i) => year - i).map(y => (
              <SelectItem key={y} value={String(y)}>
                {gt('{year} season', { year: String(y), $id: 'profileCard.namedSeason' })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {custom ? <div className="grid grid-cols-2 gap-2">
        <Label className="min-w-0"><T id="profileCard.start">Start</T>
          <Input className="mt-1 block min-w-0 px-1" type="date" required value={start} max={end}
            onChange={e => onChange({ period: { start: e.target.value, end } })} />
        </Label>
        <Label className="min-w-0"><T id="profileCard.end">End</T>
          <Input className="mt-1 block min-w-0 px-1" type="date" required value={end} min={start}
            onChange={e => onChange({ period: { start, end: e.target.value } })} />
        </Label>
      </div> : <p className="text-xs text-muted-foreground">{date(start)} – {date(end)}</p>}
    </>
  );
}

export function QuickPeriodForm({ game, today, settings, onChange }: PeriodProps) {
  const [draft, setDraft] = useState<PeriodSettings>(() => ({
    period: settings.period, customDates: settings.customDates, lastSeason: settings.lastSeason,
  }));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { start, end } = seasonFor(game, today, draft.period);
  return (
    <form className="space-y-3 text-sm" onSubmit={async event => {
      event.preventDefault();
      try {
        if (saving) return;
        setSaving(true);
        await onChange(draft);
      } catch {
        setFailed(true);
        setSaving(false);
      }
    }}>
      <PeriodPicker game={game} today={today} settings={draft} onChange={patch => setDraft(prev => ({ ...prev, ...patch }))} />
      {failed && <p role="alert" className="text-destructive"><T id="profileCard.saveError">Could not save changes. Please try again.</T></p>}
      <Button type="submit" className="w-full" disabled={saving || !start || !end || start > end}>
        <T id="battleLogs.notes.save">Save</T>
      </Button>
    </form>
  );
}
