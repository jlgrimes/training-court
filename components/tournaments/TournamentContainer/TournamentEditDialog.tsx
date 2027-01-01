'use client';

import { useSWRConfig } from 'swr';
import { trackEvent } from '@/lib/analytics';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useRef, useState } from "react";
import { T, useGT } from "gt-react";
import { refreshProfileTotals, saveTournament, useTournamentAwards, type AwardDraft, type Awards } from "@/components/profile-cards/tournamentAwards";
import { Label } from "@/components/ui/label";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import { User } from "@supabase/supabase-js";
import { useToast } from "../../ui/use-toast";
import { Pencil } from "lucide-react";
import { DateRange } from "react-day-picker";
import { DatePicker } from "@/components/ui/date-picker";
import {
  TournamentCategory,
  allTournamentCategories,
  displayTournamentCategory,
} from "../Category/tournament-category.types";
import { TournamentCategoryIcon } from "../Category/TournamentCategoryIcon";
import { TournamentPlacement } from "../Placement/tournament-placement.types";
import { TournamentPlacementSelect } from "../Placement/TournamentPlacementSelect";
import { tournamentFormats } from "../Format/tournament-format.types";
import { PTCG_TOURNAMENT_CONFIG, TournamentGameConfig } from "../utils/tournament-game-config";
import { DecklistSelect } from "@/components/ptcg/deckbuilder/DecklistSelect";
import { toUtcNoon } from "../../../packages/core/src/tournaments/options";

interface TournamentEditDialogProps {
  tournamentId: string;
  tournamentName: string;
  tournamentCategory: TournamentCategory | null;
  tournamentPlacement: TournamentPlacement | null;
  tournamentDateRange: DateRange;
  tournamentFormat: string | null;
  tournamentDeck: string | null;
  tournamentDecklistId: string | null;
  user: User | null;
  updateClientTournament: (
    newName: string,
    newDateRange: DateRange,
    newCategory: TournamentCategory | null,
    newPlacement: TournamentPlacement | null,
    newFormat: string | null,
    newDecklistId: string | null
  ) => void;
  config?: TournamentGameConfig;
  formats?: string[];
}

export const TournamentEditDialog = (props: TournamentEditDialogProps) => {
  const { toast } = useToast();
  const config = props.config ?? PTCG_TOURNAMENT_CONFIG;

  const gt = useGT();
  const [draft, setDraft] = useState<AwardDraft>({});
  const original = useRef<Awards>();
  const pointsInput = useRef<HTMLInputElement>(null);
  const moneyInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const { mutate: updateCache } = useSWRConfig();
  const { data: awards, error: awardError, mutate: retry } = useTournamentAwards(
    config.gameId, props.tournamentId, open && !!props.user);
  const [saving, setSaving] = useState(false);

  const [tournamentName, setTournamentName] = useState('');
  const [tournamentDate, setTournamentDate] = useState<DateRange | undefined>();
  const [tournamentCategory, setTournamentCategory] = useState<TournamentCategory | null>(null);
  const [tournamentPlacement, setTournamentPlacement] = useState<TournamentPlacement | null>(null);
  const [tournamentFormat, setTournamentFormat] = useState<string | null>(null);
  const [decklistId, setDecklistId] = useState<string | null>(null);

  // seed local state when dialog opens or props change
  useEffect(() => setTournamentName(props.tournamentName), [props.tournamentName]);
  useEffect(() => setTournamentDate(props.tournamentDateRange), [props.tournamentDateRange]);
  useEffect(() => setTournamentCategory(props.tournamentCategory), [props.tournamentCategory]);
  useEffect(() => setTournamentPlacement(props.tournamentPlacement), [props.tournamentPlacement]);
  useEffect(() => setTournamentFormat(props.tournamentFormat), [props.tournamentFormat]);
  useEffect(() => setDecklistId(props.tournamentDecklistId), [props.tournamentDecklistId]);

  async function handleUpdateTournament() {
    if (!props.user || !tournamentDate?.from || saving ||
        pointsInput.current?.reportValidity() === false || moneyInput.current?.reportValidity() === false) return;

    const detailsChanged = tournamentName !== props.tournamentName ||
      tournamentDate.from.getTime() !== props.tournamentDateRange.from?.getTime() ||
      tournamentDate.to?.getTime() !== props.tournamentDateRange.to?.getTime() ||
      tournamentCategory !== props.tournamentCategory || tournamentPlacement !== props.tournamentPlacement ||
      tournamentFormat !== props.tournamentFormat || decklistId !== props.tournamentDecklistId;
    const details = detailsChanged || !Object.keys(draft).length ? {
      name: tournamentName,
      date_from: toUtcNoon(tournamentDate.from),
      date_to: toUtcNoon(tournamentDate.to ?? tournamentDate.from),
      category: tournamentCategory,
      placement: tournamentPlacement,
      format: tournamentFormat,
      ...(config.gameId === 'pokemon-tcg' ? { decklist_id: decklistId } : {}),
    } : {};

    setSaving(true);
    try {
      await saveTournament(updateCache, config.gameId, props.user.id, props.tournamentId, draft, original.current ?? {}, details);
    } catch {
      void retry();
      toast({
        variant: 'destructive',
        title: gt('Could not save changes. Please try again.', { $id: 'profileCard.saveError' }),
      });
      return;
    } finally {
      setSaving(false);
    }
    void refreshProfileTotals(updateCache, props.user.id, config.gameId);
    props.updateClientTournament(tournamentName, tournamentDate, tournamentCategory, tournamentPlacement, tournamentFormat, decklistId);
    original.current = undefined;
    setDraft({});
    trackEvent('tournament_edited', { game: config.gameId });
    toast({ title: "Tournament changes saved." });
    setOpen(false);
  }

  const resetLocal = () => {
    original.current = undefined;
    setDraft({});
    setTournamentName(props.tournamentName);
    setTournamentDate(props.tournamentDateRange);
    setTournamentCategory(props.tournamentCategory);
    setTournamentPlacement(props.tournamentPlacement);
    setTournamentFormat(props.tournamentFormat);
    setDecklistId(props.tournamentDecklistId);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetLocal();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="w-8 h-8">
          <Pencil className="h-4 w-4" color="gray" />
        </Button>
      </DialogTrigger>

      <DialogContent
        className="
          w-[min(92vw,560px)]
          p-0
          max-h-[90dvh] overflow-y-auto
          sm:rounded-2xl
        "
      >
        <div className="p-4 sm:p-6">
          <DialogHeader className="pb-2">
            <DialogTitle>Edit tournament</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <Input
              className="w-full"
              placeholder="Tournament name"
              value={tournamentName}
              onChange={(e) => setTournamentName(e.target.value)}
            />

            <div className="w-full">
              <DatePicker date={tournamentDate} setDate={setTournamentDate} />
            </div>

            <Select
              value={tournamentCategory ?? undefined}
              onValueChange={(v) => setTournamentCategory(v as TournamentCategory)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select tournament category" />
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
              value={tournamentFormat ?? undefined}
              onValueChange={(v) => setTournamentFormat(v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {(props.formats ?? tournamentFormats).map((fmt) => (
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
              <Label className="flex items-center justify-between gap-3 text-sm font-medium">
                <span><T id="profileCard.cp">Championship Points</T> (CP)</span>
                <Input ref={pointsInput} name="championship-points" className="w-24 shrink-0 tabular-nums"
                  type="number" inputMode="numeric" min={0} max={9999} step={1} disabled={saving || !awards}
                  value={draft.points ?? awards?.championship_points ?? ''}
                  onChange={event => {
                    original.current ??= awards;
                    setDraft({ ...draft, points: event.target.value });
                  }} />
              </Label>
            )}
            <Label className="flex items-center justify-between gap-3 text-sm font-medium">
              <span><T id="profileCard.prizes">Money Earned</T></span>
              <Input ref={moneyInput} name="money-earned" className="w-28 shrink-0 tabular-nums"
                type="number" inputMode="decimal" min={0} max={9999999} step={0.01} disabled={saving || !awards}
                value={draft.usd ?? awards?.money_earned ?? ''}
                onChange={event => {
                  original.current ??= awards;
                  setDraft({ ...draft, usd: event.target.value });
                }} />
            </Label>
            {awardError && <Button type="button" variant="link" onClick={() => retry()}>
              <T id="profileCard.retry">Retry loading results</T>
            </Button>}

            {config.gameId === 'pokemon-tcg' && props.user?.id && (
              <DecklistSelect
                userId={props.user.id}
                value={decklistId}
                onChange={(decklist) => setDecklistId(decklist?.id ?? null)}
              />
            )}
          </div>

          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={saving}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleUpdateTournament}
              disabled={saving || !tournamentName || !tournamentDate?.from}
            >
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};
