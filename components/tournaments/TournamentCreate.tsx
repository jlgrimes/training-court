'use client';

import { trackEvent } from '@/lib/analytics';
import * as React from 'react';
import { useCallback, useState } from 'react';
import { Plus, Loader2, Calendar as CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { DateRange } from 'react-day-picker';
import { createClient } from '@/utils/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import {
  TournamentCategory,
  allTournamentCategories,
  displayTournamentCategory,
} from './Category/tournament-category.types';
import { TournamentCategoryIcon } from './Category/TournamentCategoryIcon';
import { TournamentPlacement } from './Placement/tournament-placement.types';
import { TournamentPlacementSelect } from './Placement/TournamentPlacementSelect';
import { tournamentFormats } from './Format/tournament-format.types';
import { Database } from '@/database.types';
import { TournamentGameConfig } from './utils/tournament-game-config';
import { DecklistSelect } from '@/components/ptcg/deckbuilder/DecklistSelect';
import { T, useGT } from 'gt-react';

function toUtcNoon(date: Date | null | undefined): Date | null {
  if (!date) return null;
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  return new Date(Date.UTC(y, m, d, 12, 0, 0, 0));
}

export default function TournamentCreateDialog({
  userId,
  config,
}: { userId: string; config: TournamentGameConfig }) {
  const { toast } = useToast();
  const gt = useGT();
  const [open, setOpen] = useState(false);

  const [isCreating, setIsCreating] = useState(false);
  const [tournamentName, setTournamentName] = useState('');
  const [tournamentDate, setTournamentDate] = useState<DateRange | undefined>();
  const [tournamentCategory, setTournamentCategory] = useState<TournamentCategory | null>(null);
  const [tournamentPlacement, setTournamentPlacement] = useState<TournamentPlacement | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [decklistId, setDecklistId] = useState<string | null>(null);

  const resetForm = () => {
    setTournamentName('');
    setTournamentDate(undefined);
    setTournamentCategory(null);
    setTournamentPlacement(null);
    setFormat(null);
    setDecklistId(null);
  };

  const handleAddTournament = useCallback(async () => {
    if (!tournamentDate?.from) return;

    setIsCreating(true);
    const supabase = createClient();

    const dateFromUTC = toUtcNoon(tournamentDate.from);
    const dateToUTC = toUtcNoon(tournamentDate.to ?? tournamentDate.from);

    const { data, error } = await supabase
      .from(config.tournamentsTable)
      .insert({
        name: tournamentName,
        date_from: dateFromUTC?.toISOString(),
        date_to: dateToUTC?.toISOString(),
        user: userId,
        category: tournamentCategory,
        placement: tournamentPlacement,
        format: format,
        ...(config.gameId === 'pokemon-tcg'
          ? {
              decklist_id: decklistId,
            }
          : {}),
      })
      .select('id')
      .returns<Pick<Database['public']['Tables']['tournaments']['Row'], 'id'>[]>();

    setIsCreating(false);

    if (error) {
      toast({
        variant: 'destructive',
        title: gt('Uh oh! Something went wrong.', { $id: 'common.errorTitle' }),
        description: error.message,
      });
      return;
    }

    trackEvent('tournament_created', { game: config.gameId });
    setOpen(false);
    resetForm();
    window.location.href = `${config.basePath}/${data![0].id}`;
  }, [tournamentName, tournamentDate, tournamentCategory, tournamentPlacement, format, userId, toast, config.basePath, config.tournamentsTable, config.gameId, decklistId]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) trackEvent('tournament_editor_opened', { game: config.gameId });
        if (!next) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="mr-2 h-4 w-4" />
          <T id="tournaments.newTournament">New Tournament</T>
        </Button>
      </DialogTrigger>

      <DialogContent
        className="
          w-[min(92vw,560px)]
          p-0
          overflow-hidden
          sm:rounded-2xl
        "
      >
        <div className="p-4 sm:p-6">
          <DialogHeader className="pb-2">
            <DialogTitle><T id="tournaments.create.title">Create tournament</T></DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <Input
              className="w-full"
              placeholder={gt("Tournament name", { $id: "tournaments.create.namePlaceholder" })}
              value={tournamentName}
              onChange={(e) => setTournamentName(e.target.value)}
            />

            <div className="w-full">
              <DatePicker date={tournamentDate} setDate={setTournamentDate} />
            </div>

            <Select
              value={tournamentCategory ?? undefined}
              onValueChange={(val) => setTournamentCategory(val as TournamentCategory)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={gt("Select tournament category", { $id: "tournaments.create.categoryPlaceholder" })} />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {allTournamentCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    <div className="flex items-center gap-2">
                      <TournamentCategoryIcon category={cat} />
                      <p>{displayTournamentCategory(cat)}</p>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={format ?? undefined}
              onValueChange={(val) => setFormat(val)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={gt("Select format", { $id: "common.selectFormat" })} />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {(config.formats?.length ? config.formats : tournamentFormats).map((fmt) => (
                  <SelectItem key={fmt} value={fmt}>
                    {fmt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <TournamentPlacementSelect
              value={tournamentPlacement}
              onChange={(p: TournamentPlacement) => setTournamentPlacement(p)}
            />

            {config.gameId === 'pokemon-tcg' && (
              <DecklistSelect
                userId={userId}
                value={decklistId}
                onChange={(decklist) => setDecklistId(decklist?.id ?? null)}
              />
            )}
          </div>

          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isCreating}>
                <T id="common.cancel">Cancel</T>
              </Button>
            </DialogClose>
            <Button
              onClick={handleAddTournament}
              disabled={isCreating || !tournamentName || !tournamentDate?.from}
            >
              {isCreating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <T id="tournaments.create.add">Add tournament</T>}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
