'use client';

import { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { T } from 'gt-react';
import { ChevronDown, MoreHorizontal } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { GAME_OPTIONS, type GameId } from '@/lib/game-preferences';
import { CardEditor } from './CardEditor';
import { fetchSeason } from './fetch-season';
import { seasonFor, summarize, type CardSettings } from './season';

const themes = {
  'pokemon-tcg': { color: 'bg-blue-950', art: '/images/replay/mee-003.webp' },
  'pokemon-pocket': { color: 'bg-emerald-950', art: '/images/replay/mee-001.webp' },
};

function readSettings(key: string): CardSettings {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') ?? {};
  } catch {
    return {};
  }
}

function SeasonCard({ userId, game, active }: { userId: string; game: GameId; active: boolean }) {
  const key = `season-card:${userId}:${game}`;
  const [settings, setSettings] = useState(() => readSettings(key));
  const [open, setOpen] = useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');
  const { start, end } = seasonFor(game, today);
  const { data, error, mutate } = useSWR(
    ['season', userId, game, today],
    () => fetchSeason(userId, game, today),
  );
  const label = GAME_OPTIONS.find(option => option.id === game)!.label;
  const isTcg = game === 'pokemon-tcg';
  const stats = summarize(data ?? [], settings);
  const theme = themes[game];
  const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

  return (
    <Card className={`relative h-full overflow-hidden rounded-2xl border-0 text-white shadow-md ${theme.color}`}>
      <img
        key={settings.artwork}
        src={settings.artwork || theme.art}
        alt=""
        className="pointer-events-none absolute -right-[6%] -top-8 h-[calc(100%+2rem)] sm:top-0 sm:h-full w-[78%] sm:w-[67%] select-none object-cover [mask-image:linear-gradient(to_right,transparent,black_50%)]"
        style={{ objectPosition: settings.artwork ? '50% 25%' : 'center' }}
        onError={e => { e.currentTarget.hidden = true; }}
      />
      <div className={`absolute inset-0 bg-gradient-to-r ${isTcg ? 'from-blue-950 via-blue-950/80' : 'from-emerald-950 via-emerald-950/80'} to-transparent`} />
      <CardContent className="relative flex h-full min-h-56 sm:min-h-[252px] flex-col justify-between gap-4 bg-gradient-to-t from-black/90 via-black/10 to-black/35 p-4 tabular-nums sm:px-7 sm:pb-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold sm:text-lg">{label}</h2>
            <p className="mt-1 text-xs text-white/85">{dates.format(parseISO(start))} – {dates.format(parseISO(end))}</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" tabIndex={active ? 0 : -1}
                style={{ visibility: active ? "visible" : "hidden" }} className="h-9 w-9 shrink-0 rounded-full bg-black/50 hover:bg-black/70 hover:text-white">
                <MoreHorizontal size={20} />
                <span className="sr-only"><T id="wallet.edit">Edit card</T></span>
              </Button>
            </DialogTrigger>
            {open && <CardEditor game={game} events={data} settings={settings} onSave={next => {
              localStorage.setItem(key, JSON.stringify(next));
              setSettings(next);
              setOpen(false);
            }} />}
          </Dialog>
        </div>
        {error ? (
          <Button variant="secondary" className="self-start" tabIndex={active ? 0 : -1} onClick={() => mutate()}>
            <T id="wallet.retry">Retry loading results</T>
          </Button>
        ) : !data ? (
          <Skeleton className="h-24 bg-white/10" />
        ) : (
          <>
            <div>
              <div className="text-4xl sm:text-5xl font-semibold tracking-tight">
                {isTcg ? <>{stats.points} <span className="text-xl sm:text-2xl">CP</span></> : stats.winRate}
              </div>
              <div className="text-xs text-white/85">
                {isTcg ? <T id="wallet.cp">Championship Points</T> : <T id="wallet.winRate">Win rate</T>}
              </div>
            </div>
            <dl className="flex justify-between gap-2 sm:text-sm sm:[&_dd]:text-lg text-xs [&_dd]:mt-0.5 [&_dd]:text-base [&_dd]:font-semibold [&_dt]:text-white/80">
              <div><dt><T id="wallet.record">Record</T></dt><dd>{stats.record}</dd></div>
              <div><dt><T id="sidebar.tournaments">Tournaments</T></dt><dd>{stats.tournaments}</dd></div>
              <div><dt><T id="wallet.prizes">Prize money</T></dt><dd>{stats.prizes}</dd></div>
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

const behind = 'translateY(-44px) perspective(1300px) rotateX(0deg) scaleX(0.96)';
const flat = 'translateY(0) perspective(1300px) rotateX(0deg) scaleX(1)';

export function SeasonWallet({ userId, games }: { userId: string; games: GameId[] }) {
  const cards = GAME_OPTIONS.filter(card => games.includes(card.id));
  const preference = 'season-front:' + userId;
  const [selected, setSelected] = useState(() => {
    try { return localStorage.getItem(preference); } catch { return null; }
  });
  const index = Math.max(0, cards.findIndex(card => card.id === selected));
  const next = cards.length > 1 ? cards[(index + 1) % cards.length] : null;
  const frontCard = useRef<HTMLDivElement>(null);
  const rearCard = useRef<HTMLDivElement>(null);
  const flipping = useRef<Animation | null>(null);
  const drag = useRef<{ x: number; y: number; id: number }>();

  function flip() {
    const front = frontCard.current;
    const rear = rearCard.current;
    if (!next || !front || !rear || flipping.current?.playState === 'running') return;

    if (front.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Swap depth while the outgoing card is edge-on, then unfold it behind the new face.
      const edge = 'translateY(-53%) perspective(1300px) rotateX(-90deg) scaleX(0.94)';
      const timing = { duration: 470, easing: 'cubic-bezier(.4,0,.25,1)' };
      rear.animate([
        { transform: behind },
        { transform: flat, offset: 0.52 },
        { transform: flat },
      ], timing);
      flipping.current = front.animate([
        { transform: flat, zIndex: 2 },
        { transform: 'translateY(-12%) perspective(1300px) rotateX(-35deg) scaleX(0.98)', offset: 0.26, zIndex: 2 },
        { transform: edge, offset: 0.55, zIndex: 2 },
        { transform: edge, offset: 0.55, zIndex: 0 },
        { transform: behind, zIndex: 0 },
      ], timing);
    }
    setSelected(next.id);
    try { localStorage.setItem(preference, next.id); } catch { /* Storage is optional. */ }
  }

  if (!cards.length) return null;
  return (
    <div
      className={`relative isolate mx-auto grid w-full max-w-[680px] ${next ? 'select-none pt-11 [touch-action:pan-y_pinch-zoom]' : ''}`}
      onPointerDown={event => {
        if (!next || event.button !== 0 || !event.isPrimary ||
          !event.currentTarget.contains(event.target as Node) || (event.target as Element).closest('button')) return;
        drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { drag.current = undefined; }}
      onPointerUp={event => {
        const start = drag.current;
        drag.current = undefined;
        if (!start || event.pointerId !== start.id) return;
        const dx = Math.abs(event.clientX - start.x);
        const dy = Math.abs(event.clientY - start.y);
        if (dx > Math.max(44, dy * 1.25) || (dx < 5 && dy < 5)) flip();
      }}
    >
      {next && (
        <Button
          variant="ghost"
          aria-label={next.label}
          className="absolute inset-x-[2%] top-0 z-10 h-11 justify-end rounded-t-2xl text-white hover:bg-white/10 hover:text-white"
          onClick={flip}
          onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            flip();
          }}
        >
          <ChevronDown size={16} />
        </Button>
      )}
      {cards.map((card, i) => {
        const active = i === index;
        return (
          <div
            key={card.id}
            ref={active ? frontCard : rearCard}
            aria-hidden={!active}
            className="relative col-start-1 row-start-1 min-w-0"
            style={{ transform: active ? flat : behind, zIndex: active ? 1 : 0, cursor: next ? 'pointer' : undefined }}
          >
            <SeasonCard userId={userId} game={card.id} active={active} />
          </div>
        );
      })}
    </div>
  );
}
