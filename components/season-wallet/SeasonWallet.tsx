'use client';

import { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { T, useGT, useLocale } from 'gt-react';
import { ArrowDown, ArrowUp, ChevronDown, Minus, MoreHorizontal } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { GAME_OPTIONS, type GameId } from '@/lib/game-preferences';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { QuickPeriodForm } from './PeriodPicker';
import { CardEditor } from './CardEditor';
import { fetchSeason, fetchSeasonLogs } from './fetch-season';
import { useWalletLabels } from './labels';
import { FIRST_SEASON, metricsFor, shown, seasonFor, seasonYear, summarize, tieRuleFor } from './season';

const themes = {
  'pokemon-tcg': { color: 'bg-blue-950', art: '/images/replay/mee-003.webp' },
  'pokemon-pocket': { color: 'bg-emerald-950', art: '/images/replay/mee-001.webp' },
};

import { useCardSettings } from './useCardSettings';

function SeasonCard({ userId, game, active }: { userId: string; game: GameId; active: boolean }) {
  const { settings: saved, saveSettings } = useCardSettings(userId, game);
  const [open, setOpen] = useState(false);
  const [choosingPeriod, setChoosingPeriod] = useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');
  const gt = useGT();
  const locale = useLocale();
  const { games, metrics, gamesPlayed, matches } = useWalletLabels();
  const year = seasonYear(game, today);
  // Preserve an older saved range as custom dates without offering it as a preset.
  const legacy = typeof saved.period === 'number' && saved.period < FIRST_SEASON
    ? seasonFor(game, today, saved.period) : null;
  const settings = {
    ...saved,
    period: legacy ? { start: legacy.start, end: legacy.end }
      : !saved.period || saved.period === 'current' ? year : saved.period,
    lastSeason: typeof saved.lastSeason === 'number' && saved.lastSeason >= FIRST_SEASON ? saved.lastSeason : year,
  };
  const { start, end, through } = seasonFor(game, today, settings.period);
  const { data, error, mutate } = useSWR(
    ['season', userId, game, today, start, end],
    () => fetchSeason(userId, game, today, settings.period),
  );
  const label = games[game];
  const isTcg = game === 'pokemon-tcg';
  const fromLogs = isTcg && settings.source === 'logs';
  const combined = isTcg && settings.source === 'both';
  const needsLogs = (fromLogs || combined) && (shown(game, settings, 'record') ||
    shown(game, settings, 'winRate') || shown(game, settings, 'lastTen'));
  const logs = useSWR(needsLogs ? ['season-logs', userId, start, through] : null,
    () => fetchSeasonLogs(userId, start, through));
  const stats = summarize(data ?? [], settings, locale, game, logs.data);
  const trend = stats.trend;
  const trendLabel = trend === 'up' ? gt('Above overall win rate', { $id: 'wallet.up' })
    : trend === 'down' ? gt('Below overall win rate', { $id: 'wallet.down' })
    : trend === 'flat' ? gt('Same as overall win rate', { $id: 'wallet.flat' })
    : gt('Not enough results', { $id: 'wallet.pending' });
  const TrendIcon = trend === 'up' ? ArrowUp : trend === 'down' ? ArrowDown : Minus;
  const values = {
    ...stats,
    lastTen: (
      <span role="img" title={trendLabel} aria-label={trendLabel} className="flex items-center">
        <TrendIcon strokeWidth={3} size="1.25em" className={trend === 'up' ? 'text-green-400'
          : trend === 'down' ? 'text-red-400' : 'text-white/70'} />
      </span>
    ),
    cp: <>{stats.points.toLocaleString(locale)} <span className="text-xl sm:text-2xl">CP</span></>,
  };
  const [primary, ...secondary] = metricsFor(game).filter(metric => shown(game, settings, metric));
  const tieRule = tieRuleFor(game, settings);
  const logLabel = gt('Battle logs', { $id: 'sidebar.tcg.battleLogs' });
  const labels = {
    ...metrics,
    record: combined ? metrics.record : fromLogs ? logLabel : settings.individual ? gamesPlayed : matches,
    winRate: tieRule === 'third' && (settings.individual || fromLogs) ? gt('Win rate (⅓ ties)', { $id: 'wallet.thirdRate' })
      : tieRule === 'third' ? gt('Match points %', { $id: 'wallet.matchPointsPct' })
      : tieRule === 'half' ? gt('Win rate (½ ties)', { $id: 'wallet.halfRate' })
      : tieRule === 'ignore' ? gt('Win rate (no ties)', { $id: 'wallet.noTieRate' })
      : metrics.winRate,
  };
  if (fromLogs && !shown(game, settings, 'record')) labels.winRate += ' · ' + logLabel;
  const theme = themes[game];
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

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
          <div className="min-w-0">
            <h2 className="truncate font-semibold sm:text-lg">{label}</h2>
            <Popover open={active && choosingPeriod} onOpenChange={setChoosingPeriod}>
              <PopoverTrigger asChild>
                <button type="button" tabIndex={active ? 0 : -1}
                  className="-ml-1.5 rounded-md px-1.5 py-1 text-left text-xs text-white/90 hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white">
                  <span className="sr-only"><T id="wallet.period">Date range</T> </span>
                  {typeof settings.period === 'object'
                    ? dates.format(parseISO(start)) + ' – ' + dates.format(parseISO(end))
                    : gt('{year} season', { year: end.slice(0, 4), $id: 'wallet.namedSeason' })}
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" collisionPadding={12} aria-label={gt('Date range', { $id: 'wallet.period' })}
                className="w-80 max-w-[calc(100vw-1.5rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto">
                {choosingPeriod && <QuickPeriodForm game={game} today={today} settings={settings} onChange={patch => {
                  saveSettings(patch);
                  setChoosingPeriod(false);
                }} />}
              </PopoverContent>
            </Popover>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" tabIndex={active ? 0 : -1}
                style={{ visibility: active ? "visible" : "hidden" }} className="-mt-2 -mr-2 sm:-mr-5 h-9 w-9 shrink-0 rounded-full bg-black/50 hover:bg-black/70 hover:text-white">
                <MoreHorizontal size={20} />
                <span className="sr-only"><T id="wallet.edit">Edit card</T></span>
              </Button>
            </DialogTrigger>
            {open && <CardEditor game={game} today={today} userId={userId} settings={settings} onSave={(next, edits) => {
              saveSettings(next, edits);
              setOpen(false);
            }} />}
          </Dialog>
        </div>
        {error || logs.error ? (
          <Button variant="secondary" className="self-start" tabIndex={active ? 0 : -1} onClick={() => { if (error) mutate(); if (logs.error) logs.mutate(); }}>
            <T id="wallet.retry">Retry loading results</T>
          </Button>
        ) : !data || (needsLogs && !logs.data) ? (
          <Skeleton className="h-24 bg-white/10" />
        ) : (
          <>
            {primary && <div>
              <div className="break-words text-4xl sm:text-5xl font-semibold tracking-tight">{values[primary]}</div>
              <div className={primary === 'cp' ? 'sr-only' : 'text-xs text-white/90'}>{labels[primary]}</div>
            </div>}
            {secondary.length > 0 && (
              <dl className={`gap-2 text-xs sm:text-sm [&_dd]:mt-0.5 [&_dd]:text-base sm:[&_dd]:text-lg [&_dd]:font-semibold [&_dt]:text-white/90 ${secondary.length === 5 ? 'grid grid-cols-3 sm:flex sm:justify-between' : secondary.length === 4 ? 'grid grid-cols-2 sm:flex sm:justify-between' : 'flex flex-wrap justify-between'}`}>
                {secondary.map(metric => <div key={metric} className="min-w-0 break-words">
                  <dt>{labels[metric]}</dt><dd>{values[metric]}</dd>
                </div>)}
              </dl>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

const behind = 'translateY(-44px) perspective(1300px) rotateX(0deg) scaleX(0.96)';
const flat = 'translateY(0) perspective(1300px) rotateX(0deg) scaleX(1)';

export function SeasonWallet({ userId, games }: { userId: string; games: GameId[] }) {
  const { games: names } = useWalletLabels();
  const cards = GAME_OPTIONS.filter(card => card.available && games.includes(card.id) && card.id in themes);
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
      className={`relative isolate mx-auto grid w-full max-w-[calc(40.25%+27.6rem)] ${next ? 'select-none pt-11 [touch-action:pan-y_pinch-zoom]' : ''}`}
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
          aria-label={names[next.id]}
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
