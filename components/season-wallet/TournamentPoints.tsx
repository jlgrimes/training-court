'use client';

import { useState } from 'react';
import { T, useGT } from 'gt-react';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useCardSettings } from './useCardSettings';

export function TournamentPoints({ userId, tournamentId }: { userId: string; tournamentId: string }) {
  const { settings, saveSettings } = useCardSettings(userId, 'pokemon-tcg');
  const points = settings.awards?.[tournamentId]?.points;
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const gt = useGT();
  const label = gt('Championship Points', { $id: 'wallet.cp' });

  return (
    <Popover open={open} onOpenChange={value => { setOpen(value); setFailed(false); }}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" title={label}
          className="h-6 gap-1 rounded-full px-2 text-xs tabular-nums">
          {points == null ? <Plus size={12} /> : <Pencil size={12} />}
          {points} CP
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} aria-label={label} className="max-w-[calc(100vw-1.5rem)]">
        {open && <form className="space-y-3" onSubmit={event => {
          event.preventDefault();
          const value = String(new FormData(event.currentTarget).get('points') ?? '');
          try {
            saveSettings({}, { [tournamentId]: { points: value } });
            setOpen(false);
          } catch {
            setFailed(true);
          }
        }}>
          <label className="block text-sm font-medium">
            {label}
            <Input name="points" className="mt-1" type="number" inputMode="numeric" min="0" max="9999"
              step="1" defaultValue={points ?? ''} />
          </label>
          <p className="text-xs text-muted-foreground">
            <T id="wallet.storage">Settings and awards are saved in this browser only.</T>
          </p>
          {failed && <p role="alert" className="text-sm text-destructive">
            <T id="wallet.saveError">Could not save in this browser.</T>
          </p>}
          <Button type="submit" size="sm" className="w-full"><T id="battleLogs.notes.save">Save</T></Button>
        </form>}
      </PopoverContent>
    </Popover>
  );
}
