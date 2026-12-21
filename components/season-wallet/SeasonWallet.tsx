'use client';

import { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { T } from 'gt-react';
import { CalendarDays, MoreHorizontal } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { GAME_OPTIONS, type GameId } from '@/lib/game-preferences';
import { CardEditor } from './CardEditor';
import { fetchSeason } from './fetch-season';
import { seasonFor, summarize, type CardSettings } from './season';

const defaultArtwork: Record<GameId, string> = {
  'pokemon-tcg': '/images/replay/mee-003.webp',
  'pokemon-pocket': '/images/replay/mee-001.webp',
};

function readSettings(key: string): CardSettings {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') ?? {};
  } catch {
    return {};
  }
}

function SeasonCard({ userId, game }: { userId: string; game: GameId }) {
  const key = `season-card:${userId}:${game}`;
  const [settings, setSettings] = useState(() => readSettings(key));
  const [open, setOpen] = useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');
  const { start, end } = seasonFor(game, today);
  const { data, error, mutate } = useSWR(
    ['season', userId, game, today],
    () => fetchSeason(userId, game, today),
  );
  const isTcg = game === 'pokemon-tcg';
  const stats = summarize(data ?? [], settings);
  const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

  return (
    <TabsContent value={game} forceMount className="col-start-1 row-start-1 m-0 data-[state=inactive]:invisible">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground lg:absolute lg:right-16 lg:top-6">
        <CalendarDays className="h-3.5 w-3.5" />
        {dates.format(parseISO(start))} – {dates.format(parseISO(end))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" className="absolute right-2 top-3 h-9 w-9 text-muted-foreground">
            <MoreHorizontal size={18} />
            <span className="sr-only"><T id="wallet.edit">Edit card</T></span>
          </Button>
        </DialogTrigger>
        {open && <CardEditor game={game} events={data} settings={settings} onSave={next => {
          localStorage.setItem(key, JSON.stringify(next));
          setSettings(next);
          setOpen(false);
        }} />}
      </Dialog>
      <div className="mt-4 flex items-center gap-4 lg:mt-5">
        <img
          key={settings.artwork}
          src={settings.artwork || defaultArtwork[game]}
          onError={event => {
            if (event.currentTarget.getAttribute('src') !== defaultArtwork[game]) {
              event.currentTarget.src = defaultArtwork[game];
            }
          }}
          alt=""
          draggable={false}
          className="aspect-[5/7] w-[21%] max-w-20 shrink-0 rounded-md object-cover shadow-sm lg:absolute lg:left-4 lg:top-4 lg:w-[76px]"
        />
        {error ? (
          <Button variant="secondary" onClick={() => mutate()}>
            <T id="wallet.retry">Retry loading results</T>
          </Button>
        ) : !data ? (
          <Skeleton className="h-28 flex-1 lg:h-12" />
        ) : (
          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-2 gap-y-4 tabular-nums lg:grid-cols-4 lg:gap-0 lg:divide-x lg:[&>div+div]:pl-5 [&_dt]:text-xs [&_dt]:text-muted-foreground [&_dd]:mt-1 [&_dd]:break-words [&_dd]:text-lg [&_dd]:font-semibold [&_dd]:leading-6 [&_dd]:tracking-tight lg:[&_dd]:text-2xl">
            <div>
              <dt>
                {isTcg ? (
                  <>
                    <span className="xl:hidden" aria-hidden="true">CP</span>
                    <span className="sr-only xl:not-sr-only"><T id="wallet.cp">Championship Points</T></span>
                  </>
                ) : <T id="wallet.winRate">Win rate</T>}
              </dt>
              <dd>{isTcg ? stats.points : stats.winRate}</dd>
            </div>
            <div><dt><T id="wallet.record">Record</T></dt><dd>{stats.record}</dd></div>
            <div><dt><T id="sidebar.tournaments">Tournaments</T></dt><dd>{stats.tournaments}</dd></div>
            <div><dt><T id="wallet.prizes">Prize money</T></dt><dd>{stats.prizes}</dd></div>
          </dl>
        )}
      </div>
    </TabsContent>
  );
}

export function SeasonWallet({ userId, games }: { userId: string; games: GameId[] }) {
  const cards = GAME_OPTIONS.filter(game => games.includes(game.id));
  const preference = 'season-front:' + userId;
  const [selected, setSelected] = useState(() => {
    try { return localStorage.getItem(preference); } catch { return null; }
  });
  const index = Math.max(0, cards.findIndex(game => game.id === selected));
  const start = useRef<{ x: number; y: number }>();

  function selectGame(id: string) {
    setSelected(id);
    try { localStorage.setItem(preference, id); } catch { /* Storage is optional. */ }
  }

  if (!cards.length) return null;
  return (
    <Card className="relative px-4 pb-4 pt-3 lg:min-h-[140px] lg:pl-28">
      <Tabs
        className="[touch-action:pan-y_pinch-zoom]"
        value={cards[index].id}
        onValueChange={selectGame}
        onTouchStart={event => {
          start.current = undefined;
          // Ignore interactions inside the portalled card editor.
          if (!event.currentTarget.contains(event.target as Node) || event.touches.length !== 1) return;
          const touch = event.touches[0];
          start.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchCancel={() => { start.current = undefined; }}
        onTouchEnd={event => {
          const origin = start.current;
          start.current = undefined;
          if (!origin || cards.length < 2) return;
          const dx = event.changedTouches[0].clientX - origin.x;
          const dy = event.changedTouches[0].clientY - origin.y;
          if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) {
            selectGame(cards[(index + (dx < 0 ? 1 : -1) + cards.length) % cards.length].id);
          }
        }}
      >
        <div className="mb-3 flex min-h-9 items-center pr-8 lg:mb-0">
          {cards.length === 1 ? (
            <h2 className="font-semibold">{cards[0].label}</h2>
          ) : (
            <TabsList className="h-9 max-w-full overflow-x-auto">
              {cards.map(card => (
                <TabsTrigger key={card.id} value={card.id} className="px-2 py-1 text-xs transition-none sm:px-3 sm:text-sm">
                  {card.label}
                </TabsTrigger>
              ))}
            </TabsList>
          )}
        </div>
        {/* Both panels share one grid cell so switching games keeps the page still. */}
        <div className="grid">
          {cards.map(card => <SeasonCard key={card.id} userId={userId} game={card.id} />)}
        </div>
      </Tabs>
    </Card>
  );
}
