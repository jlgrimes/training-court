'use client';

import { useState } from 'react';
import { T } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { createClient } from '@/utils/supabase/client';
import { CardPicker, Preview, title } from './CardPicker';
import type { PlayCard } from '@/lib/riftbound-scans';
import type { Choices, EventRow, Game, Round } from './data';

type Result = Game['result'];
type Props = {
  event: EventRow;
  round?: Round;
  choices: Choices;
  close: (refresh: boolean) => void;
};

function ResultLabel({ result }: { result: Result }) {
  if (result === 'W') return <T id="rift.win">Win</T>;
  if (result === 'L') return <T id="rift.loss">Loss</T>;
  return <T id="rift.tie">Tie</T>;
}

export function MatchDialog({ event, round, choices, close }: Props) {
  const [opponent, setOpponent] = useState('');
  const [legend, setLegend] = useState<string[]>([]);
  const [field, setField] = useState<string[]>([]);
  const [theirField, setTheirField] = useState<string[]>([]);
  const [theirs, setTheirs] = useState(false);
  const [result, setResult] = useState<Result>();
  const [points, setPoints] = useState('');
  const [otherPoints, setOtherPoints] = useState('');
  const [turn, setTurn] = useState<1 | 2>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const [num] = useState(() => round
    ? Math.max(0, ...round.games.map(g => g.game_num)) + 1
    : Math.max(0, ...event.rounds.map(r => r.round_num)) + 1);
  const registered = [event.battlefield_1_id, event.battlefield_2_id, event.battlefield_3_id].filter(Boolean);
  const options = round && !theirs && registered.length
    ? choices.cards.filter(c => registered.includes(c.id)) : choices.cards;
  const selected = (round ? [field[0], theirField[0]] : legend)
    .map(key => choices.cards.find(c => c.id === key)).filter((c): c is PlayCard => !!c);

  async function save() {
    if (!result || busy || conflict) return;
    setBusy(true);
    setError(false);
    try {
      const db = createClient();
      const response = round
        ? await db.from('riftbound_tournament_games').insert({
          id, round_id: round.id, game_num: num, result, turn_order: turn ?? null,
          points: points === '' ? null : Number(points), opponent_points: otherPoints === '' ? null : Number(otherPoints),
          battlefield_id: field[0] ?? null, opponent_battlefield_id: theirField[0] ?? null,
        })
        : await db.from('riftbound_tournament_rounds').insert({
          id, tournament_id: event.id, round_num: num, match_result: result,
          opponent_name: opponent.trim() || null,
          opponent_archetype_id: choices.archetypes[legend[0]] ?? null,
        });
      if (response.error?.code === '23505') {
        setConflict(true);
        setBusy(false);
        return;
      }
      if (response.error) throw response.error;
      close(true);
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) close(conflict); }}>
    <DialogContent aria-describedby={undefined}
      className="max-h-[94dvh] w-[96vw] max-w-4xl gap-3 overflow-y-auto rounded-xl p-4 sm:p-6">
      <DialogTitle className="truncate pr-6">
        {round ? <><T id="rift.round">Round</T> {round.round_num} · <T id="rift.game">Game</T></>
          : <T id="rift.round">Round</T>} {num} · {event.name}
      </DialogTitle>
      <form className="min-w-0 space-y-3" onSubmit={e => { e.preventDefault(); void save(); }}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span><T id="common.result">Result</T></span>
          {(['W', 'L', 'T'] as const).map(r => <Button type="button" key={r} size="sm"
            variant={result === r ? 'default' : 'outline'} aria-pressed={result === r} onClick={() => setResult(r)}>
            <ResultLabel result={r} />
          </Button>)}
        </div>
        {round ? <>
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label><T id="rift.points">Your points</T>
              <Input className="w-24" type="number" min={0} max={2147483647} value={points} onChange={e => setPoints(e.target.value)} />
            </label>
            <label><T id="rift.theirPoints">Opponent points</T>
              <Input className="w-24" type="number" min={0} max={2147483647} value={otherPoints} onChange={e => setOtherPoints(e.target.value)} />
            </label>
            {([1, 2] as const).map(n => <Button type="button" key={n} variant={turn === n ? 'default' : 'outline'}
              aria-pressed={turn === n} onClick={() => setTurn(turn === n ? undefined : n)}>
              {n === 1 ? <T id="rift.first">Went first</T> : <T id="rift.second">Went second</T>}
            </Button>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={!theirs ? 'default' : 'outline'} onClick={() => setTheirs(false)}>
              <T id="rift.yours">Your battlefield</T>
            </Button>
            <Button type="button" size="sm" variant={theirs ? 'default' : 'outline'} onClick={() => setTheirs(true)}>
              <T id="rift.theirs">Opponent battlefield</T>
            </Button>
          </div>
        </> : <label className="block space-y-1 text-sm">
          <span><T id="common.opponent">Opponent</T></span>
          <Input maxLength={120} value={opponent} onChange={e => setOpponent(e.target.value)} />
        </label>}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {!round && <T id="rift.opponentLegend">Opponent Legend</T>}
          {selected.map((c, i) => <div className="flex items-center gap-2" key={i}>
            <Preview small card={c} />{title(c)}
          </div>)}
        </div>
        <CardPicker key={String(theirs)} cards={options} kind={round ? 'battlefield' : 'legend'}
          selected={!round ? legend : theirs ? theirField : field}
          onChange={!round ? setLegend : theirs ? setTheirField : setField} />
        {error && <p role="alert"><T id="rift.error">Could not save. Please try again.</T></p>}
        {conflict && <p role="alert"><T id="rift.conflict">Already recorded. Close to refresh.</T></p>}
        <div className="sticky bottom-0 flex justify-end gap-2 bg-background py-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => close(conflict)}>
            <T id="common.cancel">Cancel</T>
          </Button>
          <Button type="submit" disabled={!result || busy || conflict}>
            {round ? <T id="rift.saveGame">Save game</T> : <T id="rift.saveRound">Save round</T>}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
