'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { T } from 'gt-react';
import { Layers, MoreHorizontal } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '@/components/ui/carousel';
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
    <Card className={`relative h-full overflow-hidden rounded-2xl border-0 text-white shadow-sm ${theme.color}`}>
      <img
        key={settings.artwork}
        src={settings.artwork || theme.art}
        alt=""
        className="pointer-events-none absolute -right-[6%] top-0 h-full w-[78%] select-none object-cover [mask-image:linear-gradient(to_right,transparent,black_50%)]"
        style={{ objectPosition: settings.artwork ? '50% 25%' : 'center' }}
        onError={e => { e.currentTarget.hidden = true; }}
      />
      <div className={`absolute inset-0 bg-gradient-to-r ${isTcg ? 'from-blue-950 via-blue-950/80' : 'from-emerald-950 via-emerald-950/80'} to-transparent`} />
      <CardContent className="relative flex min-h-56 flex-col justify-between gap-4 bg-gradient-to-t from-black/90 via-black/10 to-black/35 p-4 tabular-nums sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">{label}</h2>
            <p className="text-xs text-white/85">{dates.format(parseISO(start))} – {dates.format(parseISO(end))}</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" tabIndex={active ? 0 : -1}
                className="h-9 w-9 shrink-0 rounded-full bg-black/50 hover:bg-black/70 hover:text-white">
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
              <div className="text-4xl font-semibold tracking-tight">
                {isTcg ? <>{stats.points} <span className="text-xl">CP</span></> : stats.record}
              </div>
              <div className="text-xs text-white/85">
                {isTcg ? <T id="wallet.cp">Championship Points</T> : <T id="wallet.record">Record</T>}
              </div>
            </div>
            <dl className="flex justify-between gap-2 text-xs [&_dd]:mt-0.5 [&_dd]:text-base [&_dd]:font-semibold [&_dt]:text-white/80">
              {isTcg && <div><dt><T id="wallet.record">Record</T></dt><dd>{stats.record}</dd></div>}
              <div><dt><T id="sidebar.tournaments">Tournaments</T></dt><dd>{stats.tournaments}</dd></div>
              <div><dt><T id="wallet.prizes">Prize money</T></dt><dd>{stats.prizes}</dd></div>
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function SeasonWallet({ userId, games }: { userId: string; games: GameId[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const cards = GAME_OPTIONS.filter(option => games.includes(option.id));
  const preference = 'season-front:' + userId;
  const [initialGame] = useState(() => {
    try { return localStorage.getItem(preference); } catch { return null; }
  });
  const startIndex = Math.max(0, cards.findIndex(card => card.id === initialGame));
  const [index, setIndex] = useState(startIndex);
  const front = cards[index] ?? cards[0];

  useEffect(() => {
    if (front && cards.length > 1) {
      try { localStorage.setItem(preference, front.id); } catch { /* Browsing without storage is fine. */ }
    }
  }, [front, cards.length, preference]);

  useEffect(() => {
    if (!api) return;
    const update = () => setIndex(api.selectedScrollSnap());
    update();
    api.on('select', update).on('reInit', update);
    return () => { api.off('select', update).off('reInit', update); };
  }, [api]);

  if (!front) return null;
  return (
    <Carousel setApi={setApi} opts={{ startIndex, loop: cards.length > 1, watchDrag: cards.length > 1 }}
      className="mx-auto w-full max-w-[480px]">
      {cards.map((card, i) => card !== front && (
        <Button key={card.id} variant="ghost" onClick={() => api?.scrollTo(i)}
          className={`mx-2 -mb-4 flex h-14 w-[calc(100%-1rem)] justify-start gap-2 rounded-t-2xl pb-6 text-white hover:bg-slate-800 hover:text-white ${themes[card.id].color}`}>
          <Layers size={15} /> {card.label}
        </Button>
      ))}
      <CarouselContent className="ml-0 touch-pan-y">
        {cards.map(card => (
          <CarouselItem key={card.id} className="pl-0" aria-hidden={card !== front}>
            <SeasonCard userId={userId} game={card.id} active={card === front} />
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
