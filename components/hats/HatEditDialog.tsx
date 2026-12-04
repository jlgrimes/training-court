'use client';

import { useRef, useState } from 'react';
import { T, useGT } from 'gt-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { HatType, hatOverlays } from '@/components/archetype/sprites/hats/hats.config';
import { cn } from '@/lib/utils';
import { Check, Sparkles } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

export type HatOptionValue = HatType | 'none';

interface HatEditDialogProps {
  tournamentName: string;
  currentHat: string | null;
  onChange: (nextHat: string | null) => Promise<void> | void;
}

const labels = {
  none: <T id="tournaments.hats.none">No hat</T>,
  santa: <T id="tournaments.hats.santa">Santa hat</T>,
  top: <T id="tournaments.hats.top">Top hat</T>,
  beanie: <T id="tournaments.hats.beanie">Green beanie</T>,
};

const options: HatOptionValue[] = ['none', ...Object.keys(hatOverlays) as HatType[]];

const isOptionEnabled = (option: HatOptionValue) =>
  option === 'none' || !hatOverlays[option].disabled;

export function HatEditDialog({ tournamentName, currentHat, onChange }: HatEditDialogProps) {
  const { toast } = useToast();
  const gt = useGT();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestPending = useRef(false);
  const activeHat = options.find((option) => option === currentHat && isOptionEnabled(option)) ?? 'none';

  const handleSelect = async (option: HatOptionValue) => {
    if (requestPending.current || !isOptionEnabled(option)) return;
    requestPending.current = true;
    setSaving(true);

    try {
      await onChange(option === 'none' ? null : option);
      toast({ title: gt("Hat selection saved", { $id: "tournaments.hats.saved" }) });
      setOpen(false);
    } catch (error: unknown) {
      const message = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Please try again.';
      toast({ variant: 'destructive', title: 'Could not update hat', description: message });
    } finally {
      requestPending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="w-8 h-8">
          <Sparkles aria-hidden="true" className="h-4 w-4" color="gray" />
          <span className="sr-only"><T id="tournaments.hats.choose">Choose a hat</T></span>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(92vw,640px)] max-h-[90vh] overflow-y-auto sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle>Choose a hat for {tournamentName}</DialogTitle>
          <p className="text-sm text-muted-foreground">Applies to this tournament only.</p>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2" aria-busy={saving}>
          {options.map((option) => {
            const isActive = activeHat === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => handleSelect(option)}
                aria-pressed={isActive}
                disabled={saving || !isOptionEnabled(option)}
                className={cn(
                  'flex items-center gap-3 rounded-lg border p-3 text-left transition',
                  'enabled:hover:border-primary/60 enabled:hover:bg-muted disabled:opacity-60',
                  isActive && 'border-primary bg-primary/5'
                )}
              >
                <div className="relative flex h-12 w-12 items-center justify-center rounded-md border bg-background">
                  {option !== 'none' && (
                    <img src={hatOverlays[option].src} alt="" className="h-10 w-10 object-contain" />
                  )}
                  {isActive && <Check aria-hidden="true" className="absolute -right-1 -top-1 h-4 w-4 text-primary" />}
                </div>
                <span className="font-medium leading-tight">{labels[option]}</span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
