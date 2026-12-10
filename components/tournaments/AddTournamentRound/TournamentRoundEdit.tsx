'use client';

import { type ReactElement, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../../ui/button";
import { Card, CardHeader, CardTitle } from "../../ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../ui/dialog";
import { createClient } from "@/utils/supabase/client";
import { useToast } from "../../ui/use-toast";
import { AddArchetype } from "../../archetype/AddArchetype/AddArchetype";
import { GhostIcon, HandIcon, HandshakeIcon, Loader2 } from "lucide-react";
import { RoundResultInput } from "./RoundResultInput";
import { Database } from "@/database.types";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ImmediateMatchEndScenarios, MATCH_END_REASONS } from "../TournamentConstants/constants";
import { Label } from "@/components/ui/label";
import { useGT } from "gt-react";

type RoundRow = Database['public']['Tables']['tournament rounds']['Row'];

type TournamentRoundEditProps = {
  tournamentId: string;
  userId: string;
  editedRoundNumber: number;
  updateClientRounds: (newRound: RoundRow) => void;
  replaceClientRounds?: (rounds: RoundRow[]) => void;
  roundsTableName?: string;
} & (
  | { trigger: ReactElement; existingRound?: never; onClose?: never }
  | { trigger?: never; existingRound: RoundRow; onClose: () => void }
);

export default function TournamentRoundEdit(props: TournamentRoundEditProps) {
  const { toast } = useToast();
  const gt = useGT();
  const roundsTable = props.roundsTableName ?? 'tournament rounds';

  const [open, setOpen] = useState(false);
  const [deck, setDeck] = useState<string | undefined>(undefined);
  const [result, setResult] = useState<string[]>([]);
  const [turnOrders, setTurnOrders] = useState<string[]>([]);
  const [immediateMatchEnd, setImmediateMatchEnd] = useState<ImmediateMatchEndScenarios | null>(null);
  const [loading, setLoading] = useState(false);
  const saving = useRef(false);
  const newRoundId = useRef<string>();

  const ifChangesWereMade: boolean = useMemo(() => {
    return !props.existingRound || (props.existingRound.deck !== deck) || (props.existingRound.result.join() !== result.join()) || (props.existingRound.match_end_reason !== immediateMatchEnd) || ((props.existingRound.turn_orders?.join() ?? '') !== turnOrders.join());
  }, [props.existingRound, deck, result, immediateMatchEnd, turnOrders]);

  useEffect(() => {
    if (immediateMatchEnd === MATCH_END_REASONS.ID) {
      setResult(['T']);
    } else if (immediateMatchEnd === MATCH_END_REASONS.NO_SHOW || immediateMatchEnd === MATCH_END_REASONS.BYE) {
      setResult(['W']);
    } else {
      setResult([]);
    }
  }, [immediateMatchEnd]);

  useEffect(() => {
    setDeck(props.existingRound?.deck ?? undefined)
  }, [props.existingRound?.deck]);

  useEffect(() => {
    if (props.existingRound?.match_end_reason) {
      setImmediateMatchEnd(props.existingRound.match_end_reason as ImmediateMatchEndScenarios)
    }
  }, [props.existingRound?.match_end_reason]);

  useEffect(() => {
    setResult(props.existingRound?.result ?? []);

    if (!props.existingRound?.turn_orders && props.existingRound?.result) {
      setTurnOrders(props.existingRound?.result.map((res) => ''))
    } else if (props.existingRound?.turn_orders) {
      setTurnOrders(props.existingRound.turn_orders)
    }
  }, [props.existingRound?.turn_orders, props.existingRound?.result]);

  const closeEditor = () => {
    if (props.onClose) {
      props.onClose();
    } else {
      setOpen(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving.current) return;

    if (nextOpen) {
      setDeck(undefined);
      setResult([]);
      setTurnOrders([]);
      setImmediateMatchEnd(null);
      newRoundId.current = undefined;
    }
    setOpen(nextOpen);
  };

  const handleRoundEdit = async () => {
    if (saving.current) return;
    saving.current = true;
    setLoading(true);

    try {
      const supabase = createClient();
      const table = supabase.from(roundsTable);
      const details = { result, deck, match_end_reason: immediateMatchEnd, turn_orders: turnOrders };
      const request = props.existingRound
        ? table.update(details).eq('id', props.existingRound.id).eq('tournament', props.tournamentId)
        : table.insert({
          ...details,
          id: newRoundId.current ??= crypto.randomUUID(),
          tournament: props.tournamentId,
          round_num: props.editedRoundNumber,
          user: props.userId,
        });
      const { data, error } = await request.select().returns<RoundRow[]>().single();

      if (!props.existingRound && error?.code === '23505') {
        const { data: currentRounds, error: refreshError } = await supabase
          .from(roundsTable)
          .select('*')
          .eq('tournament', props.tournamentId)
          .order('round_num', { ascending: true })
          .returns<RoundRow[]>();

        if (refreshError) throw new Error(refreshError.message);
        props.replaceClientRounds?.(currentRounds);

        // A retry can arrive after the first request saved but lost its response.
        if (currentRounds.some(round => round.id === newRoundId.current)) {
          closeEditor();
        } else {
          toast({
            title: gt('Round already saved', { $id: 'tournaments.rounds.conflictTitle' }),
            description: gt('The round list has been refreshed. Review the round number before saving your draft.', { $id: 'tournaments.rounds.conflictDescription' }),
          });
        }
        return;
      }

      if (error) throw new Error(error.message);

      props.updateClientRounds(data);
      closeEditor();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Uh oh! Something went wrong.",
        description: error instanceof Error ? error.message : "An unexpected error occurred.",
      });
    } finally {
      saving.current = false;
      setLoading(false);
    }
  };

  const roundTitle = <>Round {props.editedRoundNumber}</>;
  const fields = (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-col w-full gap-2">
        <Label>Opponent's deck</Label>
        <AddArchetype archetype={deck} setArchetype={setDeck} isDisabled={immediateMatchEnd !== null} />
      </div>
      <div className="flex flex-col w-full gap-2">
        <RoundResultInput result={result} setResult={setResult} isMatchImmediatelyEnded={!!immediateMatchEnd} turnOrder={turnOrders} setTurnOrder={setTurnOrders} />
      </div>
      <div className="flex flex-col w-full gap-2">
        <Label>Other outcome</Label>
        <ToggleGroup className="flex-wrap justify-start" type='single' variant='outline' value={immediateMatchEnd ?? undefined} onValueChange={(value) => {
          if (value === '') return setImmediateMatchEnd(null);
          setImmediateMatchEnd(value as ImmediateMatchEndScenarios);
        }}>
          <ToggleGroupItem value={MATCH_END_REASONS.ID}>
            <HandshakeIcon className="mr-1 h-4 w-4" />
            {MATCH_END_REASONS.ID}
          </ToggleGroupItem>
          <ToggleGroupItem value={MATCH_END_REASONS.NO_SHOW}>
            <GhostIcon className="mr-1 h-4 w-4" />
            {MATCH_END_REASONS.NO_SHOW}
          </ToggleGroupItem>
          <ToggleGroupItem value={MATCH_END_REASONS.BYE}>
            <HandIcon className="mr-1 h-4 w-4" />
            {MATCH_END_REASONS.BYE}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button className='col-span-2' onClick={handleRoundEdit} type="submit" disabled={loading || (!ifChangesWereMade || ((immediateMatchEnd === null) && (!deck || (result.length === 0))))}>
          {loading ? (<><Loader2 className="animate-spin mr-2 h-4 w-4 text-white" /> Saving...</>) : props.existingRound ? 'Update round' : 'Add round'}</Button>
        <Button variant='secondary' type="button" disabled={loading} onClick={() => {
          if (!saving.current) closeEditor();
        }}>Cancel</Button>
      </div>
    </div>
  );

  if (props.trigger) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>{props.trigger}</DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] overflow-y-auto rounded-lg"
        >
          <DialogHeader>
            <DialogTitle>{roundTitle}</DialogTitle>
          </DialogHeader>
          {fields}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="my-2 flex justify-between items-center dark:text-gray-400">
          <Label>{roundTitle}</Label>
        </CardTitle>
        {fields}
      </CardHeader>
    </Card>
  );
}
