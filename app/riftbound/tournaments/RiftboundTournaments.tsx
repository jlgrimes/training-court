'use client';

import { useState } from 'react';
import { T } from 'gt-react';
import useSWR from 'swr';
import { Plus, Trophy } from 'lucide-react';
import { Header } from '@/components/ui/header';
import { Button } from '@/components/ui/button';
import { useGameGuard } from '@/hooks/useGameGuard';
import { Preview, title } from './CardPicker';
import { NewTournament } from './NewTournament';
import { MatchDialog } from './MatchDialog';
import { catalog, history, record, type EventRow, type Round } from './data';

export function RiftboundTournaments({ preview }: { preview: boolean }) {
  const { user, loading, enabled } = useGameGuard('riftbound');
  if (loading || !user || !enabled) return null;
  if (!preview) return (
    <>
      <Header><T id="riftbound.tournaments">Riftbound Tournaments</T></Header>
      <div className="flex flex-col items-center gap-3 rounded-lg border px-6 py-12 text-center">
        <Trophy className="h-8 w-8 text-muted-foreground" aria-hidden />
        <h2 className="font-semibold"><T id="riftbound.active">Your beta access is active</T></h2>
        <p className="text-sm text-muted-foreground">
          <T id="riftbound.upcoming">Tournament tracking is coming soon.</T>
        </p>
      </div>
    </>
  );
  return <Tracker key={user.id} userId={user.id} />;
}

function Tracker({ userId }: { userId: string }) {
  const choices = useSWR(['riftbound-cards', userId], () => catalog(), { revalidateOnFocus: false });
  const events = useSWR(['riftbound-events', userId], () => history(userId));
  const [creating, setCreating] = useState(false);
  const [modal, setModal] = useState<{ event: EventRow; round?: Round }>();
  const data = choices.data;
  const rows = events.data;
  const failed = choices.error || events.error;
  const editing = creating || !rows?.length;
  const byId = (id?: string | null) => data?.cards.find(c => c.id === id);
  const legend = (key: string | null) => data?.cards.find(c =>
    c.type === 'legend' && data.archetypes[c.id] === key);
  const preview = (key: string | null) => {
    const card = byId(key);
    return card && <Preview small card={card} />;
  };
  return <div className="min-w-0 space-y-5">
    <Header actionButton={!editing && data ? <Button onClick={() => setCreating(true)}>
      <Plus size={16} className="mr-2" /><T id="rift.new">New tournament</T>
    </Button> : undefined}><T id="riftbound.tournaments">Riftbound Tournaments</T></Header>
    {failed && <div role="alert" className="flex items-center gap-3 text-sm">
      <T id="common.errorTitle">Something went wrong.</T>
      <Button variant="outline" onClick={() => { void choices.mutate(); void events.mutate(); }}>
        <T id="admin.rift.retry">Reload</T>
      </Button>
    </div>}
    {(!data || !rows) && !failed && <div role="status" className="space-y-3">
      <T id="admin.rift.loading">Loading…</T>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map(i =>
        <div key={i} className="aspect-[5/7] animate-pulse rounded-xl bg-muted" />)}</div>
    </div>}
    {data && rows && <>
      {editing && <NewTournament choices={data} ensureCatalog={async () => {
        if (Object.keys(data.archetypes).length) return data;
        const imported = await catalog(true);
        await choices.mutate(imported, false);
        return imported;
      }} saved={() => { setCreating(false); void events.mutate(); }}
        cancel={rows.length ? () => setCreating(false) : undefined} />}
      {rows.map(event => {
        const own = legend(event.archetype_id);
        return <article key={event.id} className="divide-y rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-3 p-4">
            {own && <Preview small card={own} />}
            <div className="min-w-0 flex-1 basis-36">
              <h2 className="break-words font-semibold">{event.name}</h2>
              <p className="text-sm">{own && title(own)}</p>
              <p className="text-xs text-muted-foreground">{event.date_from} · {record(event.rounds)}</p>
            </div>
            {preview(event.battlefield_1_id)}{preview(event.battlefield_2_id)}{preview(event.battlefield_3_id)}
            <Button size="sm" onClick={() => setModal({ event })}><T id="rift.addRound">Add round</T></Button>
          </div>
          {event.rounds.map(round => {
            const foe = legend(round.opponent_archetype_id);
            return <div key={round.id} className="space-y-3 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span><T id="rift.round">Round</T> {round.round_num}</span>
                <strong className="rounded bg-muted px-2 py-1">{round.match_result}</strong>
                {foe && <Preview small card={foe} />}
                <span className="min-w-0 flex-1 break-words">{[round.opponent_name, foe && title(foe)].filter(Boolean).join(' · ')}</span>
                <Button size="sm" variant="outline" onClick={() => setModal({ event, round })}>
                  <T id="rift.addGame">Add game</T>
                </Button>
              </div>
              {round.games.map(game => <div key={game.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/60 p-2">
                <span><T id="rift.game">Game</T> {game.game_num}</span>
                <strong>{game.result}</strong>
                {game.turn_order === 1 && <T id="rift.first">Went first</T>}
                {game.turn_order === 2 && <T id="rift.second">Went second</T>}
                {preview(game.battlefield_id)}
                <span>{game.points ?? '–'} / {game.opponent_points ?? '–'}</span>
                {preview(game.opponent_battlefield_id)}
              </div>)}
            </div>;
          })}
        </article>;
      })}
      {modal && <MatchDialog {...modal} choices={data} close={refresh => {
        setModal(undefined);
        if (refresh) void events.mutate();
      }} />}
    </>}
  </div>;
}
