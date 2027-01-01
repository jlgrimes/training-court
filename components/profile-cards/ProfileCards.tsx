'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { atomFamily, useRecoilState } from 'recoil';
import { format, parseISO } from 'date-fns';
import { T, useGT, useLocale } from 'gt-react';
import { ChevronDown, MoreHorizontal } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { GAME_OPTIONS, type GameId } from '@/lib/game-preferences';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cardProviders } from '@/components/card-search/providers';
import { QuickPeriodForm } from './PeriodPicker';
import { ProfileCardEditor } from './ProfileCardEditor';
import { fetchSummary, emptySummary } from './fetch-season';
import { useProfileCardLabels } from './labels';
import { artworkFor, type CardSettings, type SeasonSummary, FIRST_SEASON, metricsFor, shown, seasonFor, seasonYear, summarize, tieRuleFor } from './season';

const themes = {
  'pokemon-tcg': { color: 'bg-blue-950' },
  'pokemon-pocket': { color: 'bg-emerald-950' },
};

import { useProfileCardSettings } from './useProfileCardSettings';
import { trackEvent } from '@/lib/analytics';

// Keep the last complete view together while a new period or source loads.
const profileCardView = atomFamily<
  { settings: CardSettings; summary: SeasonSummary } | null,
  { userId: string; game: GameId }
>({ key: 'profileCardView', default: null });

function ProfileCard({ userId, game, active }: { userId: string; game: GameId; active: boolean }) {
  const { settings: saved, revision, error: cardError, retry, saveSettings } = useProfileCardSettings(userId, game);
  const ready = revision !== undefined;
  async function saveCard(patch: CardSettings) {
    if (Object.keys(patch).length) await saveSettings(patch);
    trackEvent('profile_card_saved', { game });
  }
  const [open, setOpen] = useState(false);
  const [choosingPeriod, setChoosingPeriod] = useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');
  const gt = useGT();
  const locale = useLocale();
  const { games, metrics, gamesPlayed, matches } = useProfileCardLabels();
  const year = seasonYear(game, today);
  const current = useMemo<CardSettings>(() => {
    // Preserve an older saved range as custom dates without offering it as a preset.
    const legacy = typeof saved.period === 'number' && saved.period < FIRST_SEASON
      ? seasonFor(game, today, saved.period) : null;
    return {
      ...saved,
      period: legacy ? { start: legacy.start, end: legacy.end }
        : !saved.period || saved.period === 'current' ? year : saved.period,
      lastSeason: typeof saved.lastSeason === 'number' && saved.lastSeason >= FIRST_SEASON ? saved.lastSeason : year,
    };
  }, [saved, game, today, year]);
  const [previous, setPrevious] = useRecoilState(profileCardView({ userId, game }));
  const range = seasonFor(game, today, current.period);
  const label = games[game];
  const isTcg = game === 'pokemon-tcg';
  const needsResults = shown(game, current, 'record') || shown(game, current, 'winRate');
  const rounds = needsResults && !(isTcg && current.source === 'logs');
  const logs = needsResults && isTcg && (current.source === 'logs' || current.source === 'both');
  const { data: summary, error, mutate } = useSWR(
    active && ready ? [logs ? 'season-logs' : 'season-summary', userId, game, range.start, range.through, rounds] : null,
    () => fetchSummary(game, range.start, range.through, rounds, logs),
    { errorRetryCount: 1 },
  );
  useEffect(() => {
    if (active && ready && summary) setPrevious({ settings: current, summary });
  }, [active, ready, current, summary, setPrevious]);

  const pending = ready && !summary ? previous : null;
  const data = summary ?? pending?.summary;
  const settings = pending?.settings ?? current;
  const { start, end } = pending ? seasonFor(game, today, settings.period) : range;
  const fromLogs = isTcg && settings.source === 'logs';
  const combined = isTcg && settings.source === 'both';
  const stats = summarize(data ?? emptySummary, settings, locale, game);
  const values = {
    ...stats,
    cp: <>{stats.points.toLocaleString(locale)} <span className="text-xl sm:text-2xl">CP</span></>,
  };
  const [primary, ...secondary] = metricsFor(game).filter(metric => shown(game, settings, metric));
  const tieRule = tieRuleFor(game, settings);
  const logLabel = gt('Battle logs', { $id: 'sidebar.tcg.battleLogs' });
  const labels = {
    ...metrics,
    record: combined ? metrics.record : fromLogs ? logLabel : settings.individual ? gamesPlayed : matches,
    winRate: tieRule === 'third' && (settings.individual || fromLogs) ? gt('Win rate (⅓ ties)', { $id: 'profileCard.thirdRate' })
      : tieRule === 'third' ? gt('Match points %', { $id: 'profileCard.matchPointsPct' })
      : tieRule === 'half' ? gt('Win rate (½ ties)', { $id: 'profileCard.halfRate' })
      : tieRule === 'ignore' ? gt('Win rate (no ties)', { $id: 'profileCard.noTieRate' })
      : metrics.winRate,
  };
  if (fromLogs && !shown(game, settings, 'record')) labels.winRate += ' · ' + logLabel;
  const theme = themes[game];
  const { Image: CardImage, defaultArt } = cardProviders[game];
  // The back card still needs its saved artwork, even while its stats are paused.
  const artwork = artworkFor(game, current);
  // Pocket's illustration occupies roughly 10–47% of the printed card height.
  const crop = isTcg ? '-top-8 h-[calc(100%+2rem)] sm:top-0 sm:h-full' : '-top-[30%] h-[280%]';
  function dateRange(dateStyle: 'medium' | 'short') {
    const dates = new Intl.DateTimeFormat(locale, { dateStyle });
    return dates.format(parseISO(start)) + ' – ' + dates.format(parseISO(end));
  }

  return (
    <Card className={`relative h-full overflow-hidden rounded-2xl border-0 text-white shadow-md ${theme.color}`}>
      {ready && <CardImage
        card={artwork ? current.artworkCard : undefined}
        key={artwork}
        src={artwork || defaultArt}
        alt=""
        className={`pointer-events-none absolute -right-[6%] ${crop} w-[78%] sm:w-[67%] select-none object-cover [mask-image:linear-gradient(to_right,transparent,black_50%)]`}
        style={{ objectPosition: !isTcg ? '50% 28.57%' : artwork ? '50% 25%' : 'center' }}
        onLoad={e => { e.currentTarget.hidden = false; }}
        onError={e => { e.currentTarget.hidden = true; }}
      />}
      <div className={`absolute inset-0 bg-gradient-to-r ${isTcg ? 'from-blue-950 via-blue-950/80' : 'from-emerald-950 via-emerald-950/80'} to-transparent`} />
      <CardContent className="relative flex h-full min-h-56 sm:min-h-[252px] flex-col justify-between gap-4 bg-gradient-to-t from-black/90 via-black/10 to-black/35 p-4 tabular-nums sm:px-7 sm:pb-6">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 [container-type:inline-size]">
            <h2 className="break-words font-semibold leading-tight sm:text-lg">{label}</h2>
            <Popover open={active && choosingPeriod} onOpenChange={setChoosingPeriod}>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" disabled={!ready} tabIndex={active ? 0 : -1}
                  className="-ml-1.5 h-auto max-w-full whitespace-nowrap font-normal hover:text-white rounded-md px-1.5 py-1 text-left text-xs text-white/90 hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white">
                  <span className="sr-only"><T id="profileCard.period">Date range</T> </span>
                  {typeof settings.period === 'object'
                    ? <>
                        <span className="[@container(max-width:14rem)]:hidden">{dateRange('medium')}</span>
                        <span className="hidden [@container(max-width:14rem)]:inline">{dateRange('short')}</span>
                      </>
                    : gt('{year} season', { year: end.slice(0, 4), $id: 'profileCard.namedSeason' })}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" collisionPadding={12} aria-label={gt('Date range', { $id: 'profileCard.period' })}
                className="w-80 max-w-[calc(100vw-1.5rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto">
                {choosingPeriod && <QuickPeriodForm game={game} today={today} settings={current} onChange={async patch => {
                  await saveCard(patch);
                  setChoosingPeriod(false);
                }} />}
              </PopoverContent>
            </Popover>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" disabled={!ready} tabIndex={active ? 0 : -1}
                style={{ visibility: active ? "visible" : "hidden" }} className="-mt-2 -mr-2 sm:-mr-5 h-9 w-9 shrink-0 rounded-full bg-black/50 hover:bg-black/70 hover:text-white">
                <MoreHorizontal size={20} />
                <span className="sr-only"><T id="profileCard.edit">Edit profile card</T></span>
              </Button>
            </DialogTrigger>
            {open && <ProfileCardEditor game={game} today={today} userId={userId} settings={current} onSave={async next => {
              await saveCard(next);
              setOpen(false);
            }} />}
          </Dialog>
        </div>
        {error || cardError ? (
          <Button variant="secondary" className="self-start" tabIndex={active ? 0 : -1} onClick={() => { if (cardError) retry(); else mutate(); }}>
            <T id="profileCard.retry">Retry loading results</T>
          </Button>
        ) : !data ? (
          <Skeleton className="h-24 bg-white/10" />
        ) : (
          <>
            {primary && <div>
              <div className="break-words text-4xl sm:text-5xl font-semibold tracking-tight">{values[primary]}</div>
              <div className={primary === 'cp' ? 'sr-only' : 'text-xs text-white/90'}>{labels[primary]}</div>
            </div>}
            {secondary.length > 0 && (
              <dl className={`gap-2 text-xs sm:text-sm [&_dd]:mt-0.5 [&_dd]:text-base sm:[&_dd]:text-lg [&_dd]:font-semibold [&_dt]:text-white/90 ${secondary.length === 4 ? 'grid grid-cols-2 sm:flex sm:justify-between' : 'flex flex-wrap justify-between'}`}>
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

export function ProfileCards({ userId, games }: { userId: string; games: GameId[] }) {
  const { games: names } = useProfileCardLabels();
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
            <ProfileCard userId={userId} game={card.id} active={active} />
          </div>
        );
      })}
    </div>
  );
}
