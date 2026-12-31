'use client';

import { trackEvent } from '@/lib/analytics';
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../../ui/button";
import { Card, CardHeader, CardTitle } from "../../ui/card";
import { createClient } from "@/utils/supabase/client";
import { useToast } from "../../ui/use-toast";
import { AddArchetype } from "../../archetype/AddArchetype/AddArchetype";
import { GhostIcon, HandIcon, HandshakeIcon, Loader2, Plus, Trash, Upload } from "lucide-react";
import { RoundResultInput } from "./RoundResultInput";
import { Database } from "@/database.types";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MATCH_END, matchEndResult, type MatchEndReason } from "../../../packages/core/src/tournaments/options";
import { Label } from "@/components/ui/label";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useGT } from "gt-react";
import { POCKET_TOURNAMENT_CONFIG } from "../utils/tournament-game-config";

type RoundRow = Database['public']['Tables']['tournament rounds']['Row'];

export interface TournamentRoundEditProps {
  editing: boolean;
  setEditing: (editing: boolean) => void;

  tournamentId: string;
  userId: string;
  editedRoundNumber: number;
  existingRound?: RoundRow;
  updateClientRounds: (newRound: RoundRow) => void;
  replaceClientRounds?: (rounds: RoundRow[]) => void;
  /** Shown for existing rounds only: removes a mistaken or duplicated round. */
  onDeleted?: (roundId: string) => void;
  roundsTableName?: string;
}

export default function TournamentRoundEdit(props: TournamentRoundEditProps) {
  const { toast } = useToast();
  const gt = useGT();
  const roundsTable = props.roundsTableName ?? 'tournament rounds';
  const game = roundsTable === POCKET_TOURNAMENT_CONFIG.roundsTable ? 'pokemon-pocket' : 'pokemon-tcg';

  const [deck, setDeck] = useState<string | undefined>(undefined);
  const [result, setResult] = useState<string[]>([]);
  const [turnOrders, setTurnOrders] = useState<string[]>([]);
  const [immediateMatchEnd, setImmediateMatchEnd] = useState<MatchEndReason | null>(null);
  const [loading, setLoading] = useState(false);
  const saving = useRef(false);
  const newRoundId = useRef<string>();

  const ifChangesWereMade: boolean = useMemo(() => {
    return !props.existingRound || (props.existingRound.deck !== deck) || (props.existingRound.result.join() !== result.join()) || (props.existingRound.match_end_reason !== immediateMatchEnd) || ((props.existingRound.turn_orders?.join() ?? '') !== turnOrders.join());
  }, [props.existingRound, deck, result, immediateMatchEnd, turnOrders]);

  useEffect(() => {
    setResult(matchEndResult(immediateMatchEnd));
  }, [immediateMatchEnd]);

  useEffect(() => {
    setDeck(props.existingRound?.deck ?? undefined)
  }, [props.existingRound?.deck]);

  useEffect(() => {
    if (props.existingRound?.match_end_reason) {
      setImmediateMatchEnd(props.existingRound.match_end_reason as MatchEndReason)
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

  // The deck stays editable on an ID, no show or bye: picking an opponent means the round was
  // played after all, so that outcome is dropped and the games can be filled in (feedback 943).
  const handleDeckChange = (nextDeck: string) => {
    setDeck(nextDeck);
    if (nextDeck) setImmediateMatchEnd(null);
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
          trackEvent('tournament_round_added', { game });
          props.setEditing(false);
        } else {
          toast({
            title: gt('Round already saved', { $id: 'tournaments.rounds.conflictTitle' }),
            description: gt('The round list has been refreshed. Review the round number before saving your draft.', { $id: 'tournaments.rounds.conflictDescription' }),
          });
        }
        return;
      }

      if (error) throw new Error(error.message);

      trackEvent(props.existingRound ? 'tournament_round_edited' : 'tournament_round_added', { game });
      props.updateClientRounds(data);
      setResult([]);
      setImmediateMatchEnd(null);
      props.setEditing(false);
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

  const handleRoundDelete = async () => {
    const round = props.existingRound;
    if (!round || saving.current) return;
    saving.current = true;
    setLoading(true);

    try {
      const { error } = await createClient()
        .from(roundsTable)
        .delete()
        .eq('id', round.id)
        .eq('tournament', props.tournamentId);
      if (error) throw new Error(error.message);

      trackEvent('tournament_round_deleted', { game });
      props.onDeleted?.(round.id);
      props.setEditing(false);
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

  if (props.editing) return (
    <Card>
      <CardHeader>
        <CardTitle className="my-2 flex justify-between items-center dark:text-gray-400">
          <Label>Round {props.editedRoundNumber}</Label>
        </CardTitle>
        <div className="flex flex-col w-full gap-4">
          <div className="flex flex-col w-full gap-2">
            <Label>Opponent's deck</Label>
            <AddArchetype archetype={deck} setArchetype={handleDeckChange} />
          </div>
          <div className="flex flex-col w-full gap-2">
            <RoundResultInput result={result} setResult={setResult} isMatchImmediatelyEnded={!!immediateMatchEnd} turnOrder={turnOrders} setTurnOrder={setTurnOrders} />
          </div>
          <div className="flex flex-col w-full gap-2">
            <Label>Other outcome</Label>
            {/* '' rather than undefined: undefined makes Radix keep showing the outcome that was just cleared. */}
            <ToggleGroup className="justify-start" type='single' variant='outline' value={immediateMatchEnd ?? ''} onValueChange={(value) => {
                if (value === '') return setImmediateMatchEnd(null);
                setImmediateMatchEnd(value as MatchEndReason);
              }}>
              <ToggleGroupItem value={MATCH_END.ID}>
                <HandshakeIcon className="mr-1 h-4 w-4" />
                {MATCH_END.ID}
              </ToggleGroupItem>
              <ToggleGroupItem value={MATCH_END.NO_SHOW}>
                <GhostIcon className="mr-1 h-4 w-4" />
                {MATCH_END.NO_SHOW}
              </ToggleGroupItem>
              <ToggleGroupItem value={MATCH_END.BYE}>
                <HandIcon className="mr-1 h-4 w-4" />
                {MATCH_END.BYE}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button className='col-span-2' onClick={handleRoundEdit} type="submit" disabled={loading || (!ifChangesWereMade || ((immediateMatchEnd === null) && (!deck || (result.length === 0))))}>
              {loading ? (<><Loader2 className="animate-spin mr-2 h-4 w-4 text-white" /> Saving...</>) : props.existingRound ? 'Update round' : 'Add round'}</Button>
            <Button variant='secondary' type="button" disabled={loading} onClick={() => {
              if (!saving.current) props.setEditing(false);
            }}>Cancel</Button>
          </div>
          {props.existingRound && props.onDeleted && (
            <Dialog>
              <DialogTrigger asChild>
                <Button variant='ghost' size='sm' type="button" className="self-start text-destructive" disabled={loading}>
                  <Trash className="mr-2 h-4 w-4" />
                  {gt('Delete round', { $id: 'tournaments.rounds.delete' })}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{gt('Delete round {n}?', { $id: 'tournaments.rounds.deleteTitle', n: props.existingRound.round_num })}</DialogTitle>
                </DialogHeader>
                <p>{gt("This round's result and deck will be removed.", { $id: 'tournaments.rounds.deleteDescription' })}</p>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant='secondary' type="button">Cancel</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant='destructive' type="button" onClick={handleRoundDelete}>{gt('Yes, delete', { $id: 'tournaments.rounds.deleteConfirm' })}</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
      </div>
      </CardHeader>
    </Card>
  )

  return (
    <Button size='sm' variant={'outline'} onClick={() => props.setEditing(true)}>
      {props.existingRound && <><Upload className="mr-2 h-4 w-4" />Update round</>}
      {!props.existingRound && <><Plus className="mr-2 h-4 w-4" />Add round</>}
    </Button>
  )
}
