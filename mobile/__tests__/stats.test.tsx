/**
 * Stats tab: the website's /ptcg/stats Matchups page. Numbers come from the same aggregates RPC the
 * website's /api/stats/user-matchups route calls (the fake computes it like the SQL function), and the
 * math is packages/core/src/stats (website Matchups.utils / CombinedMatchups.utils).
 */
import {
  aggregateMatchupRows,
  aggregatesToMatchups,
  deckSummaries,
  filterMatchupRows,
  formatWinRate,
  matchupRecord,
  matchupRowsFromHistory,
  matchupWinRate,
  sortMatchupResults,
  tournamentFormats,
  winRateFavorability,
} from '@training-court/core';
import { act, screen, within } from '@testing-library/react-native';

import { demoSource } from '@/data/demo-source';
import { supabaseSource } from '@/data/supabase-source';
import { filterMenu, NO_DECK_PARAM, statsDeckLabel, statsFilter } from '@/features/stats/stats-view';
import { setLocaleForTests } from '@/i18n';
import { archetypeLabel } from '@/ui';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { press, pressLabel, waitForRoute } from '../test/helpers';
import { nav } from '../test/nav';

beforeEach(() => {
  fake.reset();
  statsFilter.reset();
});

const log = (id: string, archetype: string, opp: string, result: string, turn: string, user = USER.id) => ({
  id, user, archetype, opp_archetype: opp, result, turn_order: turn, format: 'SVI-MEG', decklist_id: null, notes: null, log: '', created_at: '2026-03-0' + id.slice(-1) + 'T10:00:00.000Z',
});

function seed() {
  fake.seed('logs', [
    log('l-1', 'dragapult', 'gardevoir', 'W', '1'),
    log('l-2', 'dragapult', 'gardevoir', 'L', '2'),
    log('l-3', 'dragapult', 'charizard,pidgeot', 'W', '2'),
    log('l-4', 'gardevoir', 'dragapult', 'W', '1'),
    log('l-5', 'gholdengo', 'gardevoir', 'W', '1', 'someone-else'),
  ]);
  fake.seed('tournaments', [{ id: 't-1', user: USER.id, name: 'Vegas', date_from: '2026-03-14', date_to: '2026-03-15', category: 'regional', placement: null, format: tournamentFormats[0], notes: null, deck: 'dragapult' }]);
  fake.seed('tournament rounds', [
    { id: 'r-1', tournament: 't-1', user: USER.id, round_num: 1, result: ['W', 'L', 'W'], deck: 'gardevoir', turn_orders: ['1', '2', '1'], match_end_reason: null },
    { id: 'r-2', tournament: 't-1', user: USER.id, round_num: 2, result: ['T'], deck: null, turn_orders: [], match_end_reason: 'ID' },
    { id: 'r-3', tournament: 't-1', user: USER.id, round_num: 3, result: ['L', 'L'], deck: 'raging-bolt', turn_orders: ['1', '1'], match_end_reason: null },
  ]);
}

const deckRow = (deck: string) => screen.findByLabelText(new RegExp('^' + statsDeckLabel(deck) + ', record '));

describe('matchup math (website Matchups.utils)', () => {
  test('win rate counts a tie as a third of a win; record drops ties only when there are none', () => {
    expect(matchupWinRate([2, 1, 0])).toBeCloseTo(2 / 3);
    expect(matchupWinRate([1, 1, 1])).toBeCloseTo((1 + 1 / 3) / 3);
    expect(formatWinRate([0, 0, 0])).toBeNull();
    expect(formatWinRate([1, 2, 0])).toBe('33.33%');
    expect(matchupRecord([3, 2, 0])).toBe('3-2');
    expect(matchupRecord([3, 2, 1])).toBe('3-2-1');
  });

  test.each([
    [0.7, 'highly-favorable'],
    [0.55, 'favorable'],
    [0.5, 'even'],
    [0.45, 'unfavorable'],
    [0.3, 'highly-unfavorable'],
  ] as const)('favorability thresholds: %s -> %s', (rate, fav) => expect(winRateFavorability(rate)).toBe(fav));

  test('IDs, no-shows and byes never count; tournament games use the tournament deck, date and format', () => {
    const rows = aggregateMatchupRows(
      matchupRowsFromHistory(
        [{ archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', created_at: '2026-01-01T00:00:00Z', format: 'SVI-MEG' }],
        [{ id: 't', deck: 'dragapult', date_from: '2026-02-01', format: 'GLC' }],
        [
          { tournament: 't', deck: 'gardevoir', result: ['L', 'W'], turn_orders: ['2', '1'] },
          { tournament: 't', deck: null, result: ['W'], match_end_reason: 'Bye' },
        ],
      ),
    );
    expect(rows).toHaveLength(2);
    const m = aggregatesToMatchups(rows);
    expect(m.dragapult.gardevoir.total).toEqual([2, 1, 0]);
    expect(m.dragapult.gardevoir.goingFirst).toEqual([2, 0, 0]);
    expect(m.dragapult.gardevoir.goingSecond).toEqual([0, 1, 0]);
    expect(m.dragapult.gardevoir.lastPlayed.toISOString().slice(0, 10)).toBe('2026-02-01');
    expect(aggregatesToMatchups(filterMatchupRows(rows, { sources: ['Battle Logs'], format: null })).dragapult.gardevoir.total).toEqual([1, 0, 0]);
    expect(filterMatchupRows(rows, { sources: ['Battle Logs', 'Tournament Rounds'], format: 'GLC' })).toHaveLength(1);
    expect(filterMatchupRows(rows, { sources: [], format: null })).toEqual([]);
  });

  test('a tournament with no deck set still counts, as the unknown deck (feedback 973, 1055)', () => {
    const rows = aggregateMatchupRows(
      matchupRowsFromHistory(
        [],
        [{ id: 't', deck: null, date_from: '2026-10-17', format: 'TEF-30C' }],
        [
          { tournament: 't', deck: 'dragapult', result: ['W', 'L', 'W'], turn_orders: ['1', '2', '1'] },
          { tournament: 't', deck: null, result: ['T'], match_end_reason: 'ID' },
        ],
      ),
    );
    expect(aggregatesToMatchups(rows)['']?.dragapult.total).toEqual([2, 1, 0]);
  });

  test('default sort is most played first', () => {
    const decks = deckSummaries({
      a: { x: { total: [1, 0, 0], goingFirst: [0, 0, 0], goingSecond: [0, 0, 0], lastPlayed: new Date(1) } },
      b: { x: { total: [1, 2, 0], goingFirst: [0, 0, 0], goingSecond: [0, 0, 0], lastPlayed: new Date(2) } },
    });
    expect(decks.slice().sort(sortMatchupResults('amount-played', 'desc')).map(([d]) => d)).toEqual(['b', 'a']);
    expect(decks.slice().sort(sortMatchupResults('win-rate', 'desc')).map(([d]) => d)).toEqual(['a', 'b']);
    expect(decks.slice().sort(sortMatchupResults('last-played', 'desc')).map(([d]) => d)).toEqual(['b', 'a']);
  });
});

describe('Stats tab', () => {
  test('overall numbers and one row per deck, only my games, most played first', async () => {
    seed();
    await renderApp('/stats');
    const dragapult = await deckRow('dragapult');
    // Logs W L W + tournament W L W, L L (the ID round is skipped).
    expect(dragapult.props.accessibilityLabel).toBe(archetypeLabel('dragapult') + ', record 4-4, 50%, Even, 1st 60% · 2nd 33%');
    expect((await deckRow('gardevoir')).props.accessibilityLabel).toMatch(/record 1-0, 100%, Highly favorable/);
    expect(screen.queryByLabelText(new RegExp('^' + archetypeLabel('gholdengo') + ', record'))).toBeNull();
    // Summary card: 5-4 overall.
    expect(screen.getByText('5-4')).toBeTruthy();
    expect(screen.getByText('56%')).toBeTruthy();
    const rows = screen.getAllByLabelText(/, record /).map((r) => r.props.accessibilityLabel as string);
    expect(rows[0].startsWith(archetypeLabel('dragapult'))).toBe(true);
  });

  test('source and format filters live in the header menu, and the overview says what is on', async () => {
    seed();
    await renderApp('/stats');
    await deckRow('dragapult');
    const rows = await supabaseSource.getMatchups(USER.id);
    const menu = () => filterMenu(rows, statsFilter.get());
    const choose = (label: string) => act(async () => menu().flat().find((c) => c.label === label)!.onPress());
    const on = () => menu().flat().filter((c) => c.selected).map((c) => c.label);
    expect(menu().map((section) => section.map((c) => c.label))).toEqual([['All', 'Logs', 'Tournaments'], ['All formats', tournamentFormats[0], 'SVI-MEG']]);
    expect(on()).toEqual(['All', 'All formats']);

    await choose('Tournaments');
    expect(on()).toEqual(['Tournaments', 'All formats']);
    expect(screen.getByText('Tournaments')).toBeTruthy();
    expect((await deckRow('dragapult')).props.accessibilityLabel).toMatch(/record 2-3, 40%, Unfavorable/);
    expect(screen.queryByLabelText(new RegExp('^' + archetypeLabel('gardevoir') + ', record'))).toBeNull();
    await choose('SVI-MEG');
    expect(await screen.findByText('No matchup data for this filter.')).toBeTruthy();
    await choose('Logs');
    expect(screen.getByText('Logs · SVI-MEG')).toBeTruthy();
    expect((await deckRow('dragapult')).props.accessibilityLabel).toMatch(/record 2-1, 67%, Favorable/);
    await choose('All');
    await choose('All formats');
    expect((await deckRow('dragapult')).props.accessibilityLabel).toMatch(/record 4-4/);
  });

  test('sort by win rate', async () => {
    seed();
    await renderApp('/stats');
    await deckRow('dragapult');
    await pressLabel('segment Win rate');
    const rows = screen.getAllByLabelText(/, record /).map((r) => r.props.accessibilityLabel as string);
    expect(rows[0].startsWith(archetypeLabel('gardevoir'))).toBe(true);
    // Sorted by Recent, rows say when instead of the 1st/2nd split.
    expect(within(await deckRow('dragapult')).getByText(/1st 60%/)).toBeTruthy();
    await pressLabel('segment Recent');
    expect(within(await deckRow('dragapult')).queryByText(/1st 60%/)).toBeNull();
  });

  test('tap a deck: its matchups against each opponent deck (website DeckMatchupsDetail)', async () => {
    seed();
    await renderApp('/stats');
    await press(await deckRow('dragapult'));
    await waitForRoute('/stats/[deck]');
    expect(nav.top.params.deck).toBe('dragapult');
    expect((await deckRow('gardevoir')).props.accessibilityLabel).toMatch(/record 3-2, 60%, Favorable/);
    expect((await deckRow('raging-bolt')).props.accessibilityLabel).toMatch(/record 0-2, 0%, Highly unfavorable/);
    expect((await deckRow('charizard,pidgeot')).props.accessibilityLabel).toMatch(/record 1-0/);
    expect(screen.getByText('Opponent decks')).toBeTruthy();
  });

  test('rounds of a tournament with no deck set show as "No deck set" and open like any deck (feedback 973)', async () => {
    // Anonymized shape of a reporter's event: rounds entered, deck never picked, one opponent deck unset.
    fake.seed('tournaments', [{ id: 't-2', user: USER.id, name: 'Local', date_from: '2026-10-17', date_to: '2026-10-17', category: 'local', placement: null, format: tournamentFormats[0], notes: null, deck: null }]);
    fake.seed('tournament rounds', [
      { id: 'r-1', tournament: 't-2', user: USER.id, round_num: 1, result: ['W', 'W'], deck: 'gardevoir', turn_orders: ['1', '2'], match_end_reason: null },
      { id: 'r-2', tournament: 't-2', user: USER.id, round_num: 2, result: ['L', 'W', 'L'], deck: 'dragapult', turn_orders: ['2', '1', '2'], match_end_reason: null },
      { id: 'r-3', tournament: 't-2', user: USER.id, round_num: 3, result: ['W'], deck: null, turn_orders: ['1'], match_end_reason: null },
    ]);
    await renderApp('/stats');
    const row = await deckRow('');
    expect(row.props.accessibilityLabel).toBe('No deck set, record 4-2, 67%, Favorable, 1st 100% · 2nd 33%');
    expect(within(row).getByText('No deck set')).toBeTruthy();
    expect(screen.queryByText(archetypeLabel(''))).toBeNull(); // no longer "Unknown deck"
    expect(screen.queryByText('No stats yet')).toBeNull();
    await press(row);
    await waitForRoute('/stats/[deck]');
    expect(nav.top.params.deck).toBe(NO_DECK_PARAM);
    // Title + the opponent row whose deck was never set; the hint says what the bucket is and how to empty it.
    expect(screen.getAllByText('No deck set')).toHaveLength(2);
    expect(screen.getByText("Games from tournaments or logs where you didn't pick a deck. Set the deck on the tournament to move them.")).toBeTruthy();
    expect((await deckRow('')).props.accessibilityLabel).toMatch(/^No deck set, record 1-0/);
    expect((await deckRow('gardevoir')).props.accessibilityLabel).toMatch(/record 2-0/);
    expect((await deckRow('dragapult')).props.accessibilityLabel).toMatch(/record 1-2/);
  });

  test('a real deck detail has no "No deck set" hint', async () => {
    seed();
    await renderApp('/stats');
    await press(await deckRow('dragapult'));
    await waitForRoute('/stats/[deck]');
    await deckRow('gardevoir');
    expect(screen.queryByText(/didn't pick a deck/)).toBeNull();
  });

  test('deck screen title: the no-deck route param reads "No deck set", translated', () => {
    expect(statsDeckLabel(NO_DECK_PARAM)).toBe('No deck set');
    expect(statsDeckLabel('')).toBe('No deck set');
    expect(statsDeckLabel('dragapult')).toBe(archetypeLabel('dragapult'));
    setLocaleForTests('de');
    try {
      expect(statsDeckLabel(NO_DECK_PARAM)).toBe('Kein Deck festgelegt');
    } finally {
      setLocaleForTests('en');
    }
  });

  test('empty history explains how to get stats', async () => {
    await renderApp('/stats');
    expect(await screen.findByText('No stats yet')).toBeTruthy();
  });

  test('demo data has stats for the screenshots', async () => {
    const rows = await demoSource.getMatchups('demo-user');
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(aggregatesToMatchups(rows))).toEqual(expect.arrayContaining(['dragapult', 'gardevoir']));
  });

  test('within a deck row the numbers are visible text too', async () => {
    seed();
    await renderApp('/stats');
    const row = await deckRow('dragapult');
    expect(within(row).getByText('4-4')).toBeTruthy();
    expect(within(row).getByText('50%')).toBeTruthy();
  });
});
