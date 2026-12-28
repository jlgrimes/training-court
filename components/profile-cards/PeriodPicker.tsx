'use client';

import { useState } from 'react';
import { T, useGT, useLocale } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { GameId } from '@/lib/game-preferences';
import { FIRST_SEASON, seasonFor, seasonYear, switchPeriod, type PeriodSettings } from './season';

export const selectStyle = 'mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm font-normal';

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
      <div role="group" aria-label={gt('Date range', { $id: 'profileCard.period' })}
        className="flex rounded-lg bg-muted p-1">
        {[false, true].map(useDates => (
          <Button type="button" key={String(useDates)} size="sm" variant="ghost"
            className="h-auto min-h-8 flex-1 whitespace-normal px-1 text-xs text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            aria-pressed={custom === useDates}
            onClick={() => { if (custom !== useDates) onChange(switchPeriod(game, today, settings)); }}>
            {useDates ? <T id="profileCard.custom">Custom dates</T> : <T id="profileCard.season">Season</T>}
          </Button>
        ))}
      </div>
      {!custom && (
        <select aria-label={gt('Season', { $id: 'profileCard.season' })} className={selectStyle}
          value={typeof period === 'number' ? period : year}
          onChange={e => onChange({ period: Number(e.target.value) })}>
          {Array.from({ length: year - FIRST_SEASON + 1 }, (_, i) => year - i).map(y => (
            <option key={y} value={y}>{gt('{year} season', { year: String(y), $id: 'profileCard.namedSeason' })}</option>
          ))}
        </select>
      )}
      {custom ? <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0"><T id="profileCard.start">Start</T>
          <Input className="mt-1 block min-w-0 px-1" type="date" required value={start} max={end}
            onChange={e => onChange({ period: { start: e.target.value, end } })} />
        </label>
        <label className="min-w-0"><T id="profileCard.end">End</T>
          <Input className="mt-1 block min-w-0 px-1" type="date" required value={end} min={start}
            onChange={e => onChange({ period: { start, end: e.target.value } })} />
        </label>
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
