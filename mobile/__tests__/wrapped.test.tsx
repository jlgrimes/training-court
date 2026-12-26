/** TC Wrapped: the year math (packages/core/src/stats/wrapped.ts), which slides show, and moving through them. */
import { buildWrapped, type WrappedLog, type WrappedRound, type WrappedTournament } from '@training-court/core';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { supabaseSource } from '@/data/supabase-source';
import { hasWrapped, wrappedYear } from '@/features/wrapped/wrapped-banner';
import { BANDS, LOSS_CARD, WIN_CARD } from '@/features/wrapped/wrapped-parts';
import { deckGrid, wrappedSlides } from '@/features/wrapped/wrapped-slides';
import { track } from '@/lib/analytics';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { router } from '../test/mocks/expo-router';
import { nav } from '../test/nav';

const log = (opp: string, result: string, turn: string, at: string, deck = 'dragapult'): WrappedLog => ({ archetype: deck, opp_archetype: opp, result, turn_order: turn, created_at: at, format: null });
const event = (id: string, category: string, placement: string | null, date = '2026-05-09', deck: string | null = 'dragapult'): WrappedTournament => ({ id, name: id, date_from: date, date_to: date, category, placement, format: null, deck });
const round = (tournament: string, result: string[], deck = 'gardevoir', reason: string | null = null): WrappedRound => ({ tournament, deck, result, turn_orders: null, match_end_reason: reason });

// Jest finishes native animations after 16 ms, which would race through the story. `still` keeps it on the first slide until a tap.
const PAUSED = { pathname: '/wrapped', params: { still: '0' } };

beforeEach(() => fake.reset());

describe('buildWrapped', () => {
  test('adds battle logs and tournament games per deck; IDs and other years are left out', () => {
    const w = buildWrapped(
      2026,
      [log('gardevoir', 'W', '1', '2026-03-02T18:00:00Z'), log('gardevoir', 'L', '2', '2026-03-02T19:00:00Z'), log('gardevoir', 'W', '1', '2025-06-02T19:00:00Z')],
      [event('vegas', 'regional', 't32'), event('old', 'regional', 'champion', '2025-05-09')],
      [round('vegas', ['W', 'L', 'W']), round('vegas', ['T'], 'gholdengo', 'ID'), round('old', ['W', 'W'])],
    );
    expect(w.games).toBe(5);
    expect(w.record).toEqual([3, 2, 0]);
    expect(w.decks).toEqual([{ deck: 'dragapult', record: [3, 2, 0], games: 5, winRate: 0.6, events: 1 }]);
    expect(w.months[2]).toBe(2);
    expect(w.months[4]).toBe(3);
    // The match record keeps the ID as a tie, like the tournament screen.
    expect(w.tournaments).toMatchObject({ events: 1, rounds: 2, record: [1, 0, 1] });
  });

  test('ranks a deep Regionals run over a Cup win, and a Cup win over winning locals', () => {
    const w = buildWrapped(2026, [], [event('locals', 'local', 'champion'), event('cup', 'cup', 'champion'), event('regionals', 'regional', 't32'), event('dropped', 'regional', 'dropped')], []);
    expect(w.tournaments!.finishes.map((f) => f.id)).toEqual(['regionals', 'cup', 'locals']);
    expect(w.tournaments).toMatchObject({ wins: 2, topEights: 2 });
  });

  test('streaks and the busiest day come from battle logs', () => {
    const w = buildWrapped(2026, ['W', 'W', 'W', 'L', 'W'].map((r, i) => log('gardevoir', r, i % 2 ? '2' : '1', `2026-04-0${i < 4 ? 1 : 2}T1${i}:00:00`)), [], []);
    expect(w.logs).toMatchObject({ games: 5, activeDays: 2, longestStreak: 3, record: [4, 1, 0], busiestDay: { date: '2026-04-01', games: 4 } });
    expect(w.tournaments).toBeNull();
  });

  test('one lucky game is never the best matchup', () => {
    const w = buildWrapped(2026, [log('iron-hands', 'W', '1', '2026-04-01T10:00:00'), ...Array.from({ length: 6 }, (_, i) => log('gardevoir', i < 4 ? 'W' : 'L', '1', '2026-04-01T11:00:00')), ...Array.from({ length: 5 }, () => log('gholdengo', 'L', '2', '2026-04-02T11:00:00'))], [], []);
    expect(w.bestMatchup?.deck).toBe('gardevoir');
    expect(w.nemesis?.deck).toBe('gholdengo');
  });
});

test('a tournament-only player gets no battle log slides, and the other way round', () => {
  const keys = (w: ReturnType<typeof buildWrapped>) => wrappedSlides(w).map((s) => s.key);
  const events = keys(buildWrapped(2026, [], [event('cup', 'cup', 'champion')], [round('cup', ['W', 'W'])]));
  expect(events).toEqual(['intro', 'games', 'top-deck', 'season', 'finishes', 'summary']);
  const logs = keys(buildWrapped(2026, Array.from({ length: 20 }, (_, i) => log('gardevoir', 'W', i % 2 ? '1' : '2', '2026-04-01T10:00:00')), [], []));
  expect(logs).toEqual(['intro', 'games', 'top-deck', 'logs', 'summary']);
});

test('counts January 1 through today: later games and upcoming tournaments are left out', () => {
  const today = new Date(2026, 11, 21, 15);
  const w = buildWrapped(
    2026,
    [log('gardevoir', 'W', '1', '2025-12-31T12:00:00'), log('gardevoir', 'W', '1', '2026-01-01T00:30:00'), log('gardevoir', 'W', '1', '2026-12-21T20:00:00'), log('gardevoir', 'W', '1', '2026-12-22T09:00:00')],
    [event('today', 'cup', 't4', '2026-12-21T12:00:00+00:00'), event('upcoming', 'regional', 'champion', '2026-12-28')],
    [round('today', ['W', 'W']), round('upcoming', ['W', 'W'])],
    today,
  );
  expect(w.logs?.games).toBe(2);
  expect(w.tournaments).toMatchObject({ events: 1, rounds: 1 });
  expect(w.games).toBe(4);
  // In January the finished year stays closed at December 31.
  expect(buildWrapped(2026, [log('gardevoir', 'W', '1', '2027-01-02T12:00:00')], [], [], new Date(2027, 0, 5)).games).toBe(0);
});

describe('banner', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 21, 15) }));
  afterEach(() => jest.useRealTimers());
  test('needs something played this year, up to today', () => {
    expect(hasWrapped([])).toBe(false);
    expect(hasWrapped(['2025-11-02', '2026-12-28'])).toBe(false);
    expect(hasWrapped(['2026-12-21'])).toBe(true);
  });
});

describe('contrast', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const luminance = (c: number[]) => {
    const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  // WCAG AA for normal text, on every mix of the gradient's three colors.
  test.each(Object.entries(BANDS))('text is readable everywhere on %s', (_name, band) => {
    const [a, b, c] = [band.from, band.fill, band.glow].map(rgb);
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10 - i; j++) {
        const mix = a.map((v, k) => (v * i + b[k] * j + c[k] * (10 - i - j)) / 10);
        expect(ratio(mix, rgb(band.text))).toBeGreaterThanOrEqual(4.5);
        expect(ratio(mix, rgb(band.soft))).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(ratio(rgb(band.button), rgb(band.onButton))).toBeGreaterThanOrEqual(4.5);
  });
  test.each([WIN_CARD, LOSS_CARD])('text is readable on the $fill card', (card) => {
    expect(ratio(rgb(card.fill), rgb(card.text))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(rgb(card.fill), rgb(card.soft))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(rgb(card.border), [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
  });
});

test('several versions of one deck do not repeat the same Pokémon', async () => {
  const year = wrappedYear() ?? new Date().getFullYear();
  const decks = ['dragapult', 'dragapult,dusknoir', 'dragapult,blaziken'];
  fake.seed('logs', decks.flatMap((archetype, d) => Array.from({ length: 5 - d }, () => ({ user: USER.id, archetype, opp_archetype: 'gardevoir', result: 'W', turn_order: '1', created_at: `${year}-01-05T10:00:00.000Z` }))));
  fake.seed('player_names', [{ id: USER.id, name: 'Ash Ketchum' }]);
  await renderApp(PAUSED, { screenName: 'pallet_town_01' });
  await screen.findByText(/Let's go, Ash\.$/, {}, { timeout: 8000 });
  for (const face of ['Dragapult', 'Dusknoir', 'Blaziken']) expect(screen.getByLabelText(face, { exact: true })).toBeTruthy();
});

test.each([2, 9, 10, 17, 25, 40])('the decks slide shows all %i decks, inside its space', (count) => {
  // The folded iPhone Duo has the least room.
  const { shown, columns, cell, gap } = deckGrid(count, 387, 314);
  expect(shown).toBe(count);
  expect(columns * cell + (columns - 1) * gap).toBeLessThanOrEqual(387);
  expect(Math.ceil(count / columns) * (cell + gap)).toBeLessThanOrEqual(314);
});

test('without a name it says "your", never the screen name', async () => {
  const year = wrappedYear() ?? new Date().getFullYear();
  fake.seed('logs', [{ user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', created_at: `${year}-01-05T10:00:00.000Z` }]);
  await renderApp({ pathname: '/wrapped', params: { still: '99' } }, { screenName: 'pallet_town_01' });
  await screen.findByText(`Your ${year}`, {}, { timeout: 8000 });
  expect(screen.queryByText(/pallet_town_01/)).toBeNull();
});

test('neighboring slides never share a color, even when slides are left out', () => {
  // Two decks, battle logs only, no matchup with enough games: Deck records sits right next to Battle logs.
  const slides = wrappedSlides(buildWrapped(2026, ['dragapult', 'gardevoir'].flatMap((deck) => ['iron-hands', 'gholdengo', 'joltik'].map((opp) => log(opp, 'W', '1', '2026-04-01T10:00:00', deck))), [], []));
  expect(slides.map((s) => s.key)).toEqual(['intro', 'games', 'deck-count', 'top-deck', 'deck-records', 'logs', 'summary']);
  slides.slice(1).forEach((s, i) => expect(s.band).not.toBe(slides[i].band));
});

test('the season is December and January', () => {
  expect(wrappedYear(new Date(2026, 11, 21))).toBe(2026);
  expect(wrappedYear(new Date(2027, 0, 9))).toBe(2026);
  expect(wrappedYear(new Date(2027, 1, 1))).toBeNull();
});

test('getYear reads past the 1000-row page limit', async () => {
  fake.signInAs(USER);
  fake.seed('logs', Array.from({ length: 2300 }, (_, i) => ({ id: 'l-' + String(i).padStart(5, '0'), user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', created_at: '2026-04-01T10:00:00.000Z' })));
  const { logs } = await supabaseSource.getYear(USER.id, 2026);
  expect(logs).toHaveLength(2300);
  expect(logs[0]).toEqual({
    created_at: '2026-04-01T10:00:00.000Z', archetype: 'dragapult', opp_archetype: 'gardevoir',
    result: 'W', turn_order: '1', format: null,
  });
});

jest.mock('@/lib/analytics', () => ({ ...jest.requireActual('@/lib/analytics'), track: jest.fn() }));

describe('the story', () => {
  const open = async (params: Record<string, string> = { still: '0' }) => {
    const year = wrappedYear() ?? new Date().getFullYear();
    fake.seed('logs', Array.from({ length: 12 }, () => ({ user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', created_at: `${year}-01-05T10:00:00.000Z` })));
    await renderApp({ pathname: '/', params: {} }, { screenName: 'Ash' });
    await act(async () => nav.push({ pathname: '/wrapped', params }));
    await screen.findByLabelText(/^Slide \d+ of/, { includeHiddenElements: false }, { timeout: 8000 });
  };
  const at = (slide: number) => screen.findByLabelText(new RegExp(`^Slide ${slide} of`), { includeHiddenElements: false });
  const tap = async (pageX = 700) => {
    const areas = screen.getAllByLabelText(/^(Next|Close)$/, { includeHiddenElements: false });
    const area = areas.find((x) => x.props.testID === 'story-tap') ?? areas[0];
    await act(async () => {
      fireEvent(area, 'pressIn');
      fireEvent.press(area, { nativeEvent: { pageX } });
      fireEvent(area, 'pressOut');
    });
  };
  // Both copies of the bars (white and navy) are drawn; look at the visible one.
  const bars = () => within(screen.getByLabelText(/^Slide \d+ of/, { includeHiddenElements: false })).getAllByTestId(/^bar-/).map((b) => b.props.testID.slice(4));

  test('tapping moves forward and back, and every bar before the current one is full', async () => {
    await open();
    const total = bars().length;
    const expected = (now: number) => Array.from({ length: total }, (_, i) => (i < now ? 'full' : i === now ? 'now' : 'empty'));
    for (let i = 0; i < total - 1; i++) {
      expect(bars()).toEqual(expected(i));
      await tap();
      await at(i + 2);
    }
    expect(bars()).toEqual(expected(total - 1));
    await tap(5);
    await at(total - 1);
    expect(bars()).toEqual(expected(total - 2));
  });

  test('tapping past the last slide closes the story, once', async () => {
    await open({ still: '99' });
    await tap();
    await waitFor(() => expect(nav.top.pathname).toBe('/'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  test('the X closes it from any slide', async () => {
    await open();
    await act(async () => fireEvent.press(screen.getByTestId('story-close', { includeHiddenElements: false })));
    await waitFor(() => expect(nav.top.pathname).toBe('/'));
  });

  test('sends opened and finished once each', async () => {
    const wrappedEvents = () => jest.mocked(track).mock.calls.filter(([, event]) => event.startsWith('wrapped_'));
    jest.mocked(track).mockClear();
    await open();
    expect(wrappedEvents()).toEqual([[['live', USER.id], 'wrapped_opened']]);
    const total = bars().length;
    for (let i = 1; i < total; i++) {
      await tap();
      await at(i + 1);
    }
    await tap(5);
    await at(total - 1);
    await tap();
    await at(total);
    expect(wrappedEvents()).toEqual([[['live', USER.id], 'wrapped_opened'], [['live', USER.id], 'wrapped_finished']]);
  });
});
