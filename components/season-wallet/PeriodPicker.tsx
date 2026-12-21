'use client';

import { useState } from 'react';
import { T, useGT, useLocale } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { GameId } from '@/lib/game-preferences';
import { seasonFor, seasonYear, type Period } from './season';

export const selectStyle = 'mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm font-normal';

type PeriodProps = {
  game: GameId;
  today: string;
  period?: Period;
  onChange: (period: Period) => void;
};

export function PeriodPicker({ game, today, period, onChange }: PeriodProps) {
  const gt = useGT();
  const locale = useLocale();
  const year = seasonYear(game, today);
  const custom = typeof period === 'object';
  const { start, end } = seasonFor(game, today, period);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const date = (value: string) => dates.format(new Date(value));
  return (
    <>
      <label className="block font-medium">
        <T id="wallet.period">Date range</T>
        <select className={selectStyle} value={custom ? 'custom' : String(period ?? 'current')}
          onChange={e => {
            const value = e.target.value;
            onChange(value === 'custom' ? { start, end } : value === 'current' ? value : Number(value));
          }}>
          <option value="current">{gt('Current season', { $id: 'wallet.current' })} · {year}</option>
          {Array.from({ length: year - 1998 }, (_, i) => year - i).map(y => (
            <option key={y} value={y}>{game === 'pokemon-tcg' ? (y - 1) + ' – ' + y : y}</option>
          ))}
          <option value="custom">{gt('Custom dates', { $id: 'wallet.custom' })}</option>
        </select>
      </label>
      {custom ? <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0"><T id="wallet.start">Start</T>
          <Input className="mt-1 block min-w-0 px-1" type="date" required value={start} max={end}
            onChange={e => onChange({ start: e.target.value, end })} />
        </label>
        <label className="min-w-0"><T id="wallet.end">End</T>
          <Input className="mt-1 block min-w-0 px-1" type="date" required value={end} min={start}
            onChange={e => onChange({ start, end: e.target.value })} />
        </label>
      </div> : <p className="text-xs text-muted-foreground">{date(start)} – {date(end)}</p>}
    </>
  );
}

export function QuickPeriodForm({ game, today, period, onChange }: PeriodProps) {
  const [draft, setDraft] = useState<Period>(period ?? 'current');
  const [failed, setFailed] = useState(false);
  const { start, end } = seasonFor(game, today, draft);
  return (
    <form className="space-y-3 text-sm" onSubmit={event => {
      event.preventDefault();
      try {
        onChange(draft);
      } catch {
        setFailed(true);
      }
    }}>
      <PeriodPicker game={game} today={today} period={draft} onChange={setDraft} />
      {failed && <p role="alert" className="text-destructive"><T id="wallet.saveError">Could not save in this browser.</T></p>}
      <Button type="submit" className="w-full" disabled={!start || !end || start > end}>
        <T id="battleLogs.notes.save">Save</T>
      </Button>
    </form>
  );
}
