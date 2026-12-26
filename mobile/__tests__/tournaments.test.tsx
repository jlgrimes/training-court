/**
 * Tournament flows: create, edit (details + deck), delete, list, detail, and rounds
 * (add / edit / delete, per-game W/L/T, ID / no show / bye, record recompute).
 * Expected writes mirror the website components named in each test.
 */
import { getRecord, tournamentFormats } from '@training-court/core';
import { screen, waitFor, within } from '@testing-library/react-native';

import { archetypeLabel } from '@/ui';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { pickDeck, press, pressLabel, pressText, type, waitForRoute, writesTo } from '../test/helpers';
import { nav } from '../test/nav';

beforeEach(() => fake.reset());

const T1 = { id: 't-1', user: USER.id, name: 'Las Vegas Regionals', date_from: '2026-03-14T12:00:00.000Z', date_to: '2026-03-15T12:00:00.000Z', category: 'regional', placement: 't32', format: tournamentFormats[0], notes: null, deck: 'dragapult' };
const round = (n: number, result: string[], deck: string | null = 'gardevoir', extra: object = {}) => ({ id: 'r-' + n, tournament: 't-1', user: USER.id, round_num: n, result, deck, turn_orders: result.map(() => '1'), match_end_reason: null, ...extra });

/** Tap a game result toggle: game is 1-based, value W / L / T. */
async function setGame(game: number, value: 'W' | 'L' | 'T') {
  await press(screen.getAllByText(value)[game - 1]);
}

const openTournament = (id = 't-1') => renderApp({ pathname: '/tournaments/[id]', params: { id } });

describe('create and edit tournaments', () => {
  test('create: same insert as the website TournamentCreate (UTC-noon dates), deck via AddTournamentArchetype update, opens the new tournament', async () => {
    await renderApp('/tournaments');
    await pressText('New Tournament');
    await waitForRoute('/tournament-edit');
    await type(screen.getByPlaceholderText('Tournament name'), '  Portland Regionals ');
    await type(screen.getByTestId('date-Starts'), '2026-03-14');
    await type(screen.getByTestId('date-Ends'), '2026-03-15');
    await pressLabel('Category -> Regionals');
    await pressLabel('Format -> ' + tournamentFormats[0]);
    await pressLabel('Placement -> Top 32');
    await pressText('Pick your deck');
    await pickDeck('dragapult');
    await waitForRoute('/tournament-edit');
    await pressText('Save');

    await waitForRoute('/tournaments/[id]');
    const [insert] = writesTo('tournaments', 'insert');
    expect(insert.values).toEqual({
      name: 'Portland Regionals',
      date_from: '2026-03-14T12:00:00.000Z',
      date_to: '2026-03-15T12:00:00.000Z',
      category: 'regional',
      placement: 't32',
      format: tournamentFormats[0],
      user: USER.id,
    });
    const id = fake.rows('tournaments')[0].id;
    expect(writesTo('tournaments', 'update')).toEqual([{ table: 'tournaments', op: 'update', values: { deck: 'dragapult' }, filters: [['id', id]] }]);
    expect(nav.top.params.id).toBe(id);

    expect(await screen.findByText('Portland Regionals')).toBeTruthy();
    for (const chip of ['Regionals', 'Top 32', tournamentFormats[0]]) expect(screen.getByText(chip)).toBeTruthy();
    expect(screen.getByText('0-0')).toBeTruthy();
    expect(screen.getByText('No rounds yet')).toBeTruthy();
  });

  test('create needs a name; a one-day event stores the same day for both dates; end before start snaps to start', async () => {
    await renderApp('/tournament-edit');
    await pressText('Save');
    expect(writesTo('tournaments')).toEqual([]);
    await type(screen.getByPlaceholderText('Tournament name'), 'League Cup');
    await type(screen.getByTestId('date-Starts'), '2026-05-02');
    await type(screen.getByTestId('date-Ends'), '2026-05-01');
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');
    expect(writesTo('tournaments', 'insert')[0].values).toMatchObject({ date_from: '2026-05-02T12:00:00.000Z', date_to: '2026-05-02T12:00:00.000Z', category: null, placement: null, format: null });
    // No deck picked: no deck write (deck columns are write-only).
    expect(writesTo('tournaments', 'update')).toEqual([]);
  });

  test('edit details from the list: prefilled, same update as TournamentEditDialog, deck untouched unless changed', async () => {
    fake.seed('tournaments', [T1]);
    await renderApp('/tournaments');
    await pressLabel(/^Edit: Las Vegas Regionals/);
    await waitForRoute('/tournament-edit');
    expect(await screen.findByDisplayValue('Las Vegas Regionals')).toBeTruthy();
    expect(screen.getByText('Placement: Top 32')).toBeTruthy();
    expect(screen.getByText('Category: Regionals')).toBeTruthy();
    await pressLabel('Placement -> Top 8');
    await pressText('Save');
    await waitForRoute('/tournaments');
    expect(writesTo('tournaments', 'update')).toEqual([
      { table: 'tournaments', op: 'update', values: { name: 'Las Vegas Regionals', date_from: T1.date_from, date_to: T1.date_to, category: 'regional', placement: 't8', format: T1.format }, filters: [['id', 't-1']] },
    ]);
    expect(await screen.findByText('Top 8')).toBeTruthy();
  });

  test.each([
    { picks: ['charizard', 'pidgeot'], deck: 'charizard,pidgeot' },
    { picks: [], deck: null },
  ])('edit the tournament deck to $deck in the same write as details', async ({ picks, deck }) => {
    fake.seed('tournaments', [T1]);
    await renderApp('/tournaments');
    await pressLabel(/^Edit: Las Vegas Regionals/);
    await waitForRoute('/tournament-edit');
    await pressText(archetypeLabel('dragapult'));
    await pressLabel(/^Remove /);
    await pickDeck(...picks);
    await waitForRoute('/tournament-edit');
    await pressText('Save');
    await waitForRoute('/tournaments');
    expect(writesTo('tournaments', 'update')).toEqual([
      { table: 'tournaments', op: 'update', values: { name: T1.name, date_from: T1.date_from, date_to: T1.date_to, category: T1.category, placement: T1.placement, format: T1.format, deck }, filters: [['id', T1.id]] },
    ]);
    expect(fake.rows('tournaments')[0].deck).toBe(deck);
    if (deck) expect(await screen.findByLabelText(new RegExp('^Las Vegas Regionals, ' + archetypeLabel(deck)))).toBeTruthy();
  });
});

describe('tournament list and delete', () => {
  test('list: my tournaments by year, newest first, record from rounds, deck from get_tournament_decks', async () => {
    fake.seed('tournaments', [
      T1,
      { ...T1, id: 't-2', name: 'Worlds 2025', date_from: '2025-08-15T12:00:00.000Z', date_to: '2025-08-17T12:00:00.000Z', deck: null, placement: null },
      { ...T1, id: 't-x', user: 'someone-else', name: 'Not mine' },
    ]);
    fake.seed('tournament rounds', [round(1, ['W', 'W']), round(2, ['L', 'W', 'L']), round(3, ['W', 'L', 'T']), round(4, ['T'])]);
    await renderApp('/tournaments');
    expect(await screen.findByLabelText('Las Vegas Regionals, ' + archetypeLabel('dragapult') + ', 1-1-2')).toBeTruthy();
    expect(screen.getByLabelText('Worlds 2025, no deck, no rounds')).toBeTruthy();
    expect(screen.queryByText('Not mine')).toBeNull();
    expect(screen.getByText('2026 · 1')).toBeTruthy();
    expect(screen.getByText('2025 · 1')).toBeTruthy();
    // Same record string the website computes.
    expect(getRecord([{ result: ['W', 'W'] }, { result: ['L', 'W', 'L'] }, { result: ['W', 'L', 'T'] }, { result: ['T'] }])).toBe('1-1-2');
    expect(screen.getByText('1-1-2')).toBeTruthy();
  });

  test('delete: rounds first, then the tournament (website TournamentDeleteDialog)', async () => {
    fake.seed('tournaments', [T1]);
    fake.seed('tournament rounds', [round(1, ['W']), round(2, ['L'])]);
    await renderApp('/tournaments');
    await pressLabel(/^Delete: Las Vegas Regionals/);
    await waitFor(() => expect(fake.rows('tournaments')).toHaveLength(0));
    expect(fake.writes.map((w) => [w.table, w.op, w.filters])).toEqual([
      ['tournament rounds', 'delete', [['tournament', 't-1']]],
      ['tournaments', 'delete', [['id', 't-1']]],
    ]);
    expect(fake.rows('tournament rounds')).toHaveLength(0);
    expect(await screen.findByText('No tournaments yet')).toBeTruthy();
  });

  test('empty list names the signed-in email so a second account is not mistaken for lost data (feedback #1088)', async () => {
    fake.seed('tournaments', [{ ...T1, id: 't-x', user: 'someone-else', name: 'Not mine' }]);
    await renderApp('/tournaments');
    expect(await screen.findByText('No tournaments yet')).toBeTruthy();
    expect(screen.getByText('Signed in as ' + USER.email)).toBeTruthy();
    expect(screen.getByText('Missing data you saved before? It may be under a different email.')).toBeTruthy();
    await pressText('Sign in with a different email');
    expect(await screen.findByTestId('sign-in-email')).toBeTruthy();
  });

  test('no account hint when the player has tournaments', async () => {
    fake.seed('tournaments', [T1]);
    await renderApp('/tournaments');
    expect(await screen.findByText('Las Vegas Regionals')).toBeTruthy();
    expect(screen.queryByTestId('account-hint')).toBeNull();
  });
});

describe('rounds', () => {
  test('detail shows rounds with per-game letters (website Result column) and the record', async () => {
    fake.seed('tournaments', [T1]);
    fake.seed('tournament rounds', [round(2, ['L', 'W', 'W']), round(1, ['W', 'W'])]);
    await openTournament();
    expect(await screen.findByText('Las Vegas Regionals')).toBeTruthy();
    expect(screen.getByText('2-0')).toBeTruthy();
    expect(screen.getByText('LWW')).toBeTruthy();
    expect(screen.getByText('WW')).toBeTruthy();
    const labels = screen.getAllByLabelText(/^Round \d/).map((e) => e.props.accessibilityLabel);
    expect(labels).toEqual(['Round 1, ' + archetypeLabel('gardevoir') + ', W W', 'Round 2, ' + archetypeLabel('gardevoir') + ', L W W']);
  });

  test('add a best-of-three round: same insert as the website TournamentRoundEdit, record recomputes', async () => {
    fake.seed('tournaments', [T1]);
    await openTournament();
    await pressText('Add round 1');
    await waitForRoute('/round-edit');
    expect(screen.getByText('Round 1')).toBeTruthy();
    await pressText('Pick their deck');
    await pickDeck('gardevoir');
    await waitForRoute('/round-edit');
    await setGame(1, 'W');
    await press(screen.getAllByText('1st')[0]);
    await setGame(2, 'L');
    await press(screen.getAllByText('2nd')[1]);
    await setGame(3, 'W');
    await press(screen.getAllByText('1st')[2]);
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');

    const [insert] = writesTo('tournament rounds', 'insert');
    expect(insert.values).toEqual({
      result: ['W', 'L', 'W'],
      deck: 'gardevoir',
      match_end_reason: null,
      turn_orders: ['1', '2', '1'],
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      tournament: 't-1',
      round_num: 1,
      user: USER.id,
    });
    expect(await screen.findByText('WLW')).toBeTruthy();
    expect(screen.getByText('1-0')).toBeTruthy();
    expect(screen.getByText('Add round 2')).toBeTruthy();
  });

  test('round needs an opponent deck and a result before it can be saved', async () => {
    fake.seed('tournaments', [T1]);
    await renderApp({ pathname: '/round-edit', params: { tournamentId: 't-1', roundNum: '1' } });
    await screen.findByText('Round 1');
    await setGame(1, 'W');
    await pressText('Save');
    expect(writesTo('tournament rounds')).toEqual([]);
  });

  test('a tie in game 1 ends the match: games 2 and 3 are hidden (website RoundResultInput)', async () => {
    fake.seed('tournaments', [T1]);
    await renderApp({ pathname: '/round-edit', params: { tournamentId: 't-1', roundNum: '1' } });
    await screen.findByText('Round 1');
    await setGame(1, 'T');
    expect(screen.queryByText('Game 2')).toBeNull();
    await setGame(1, 'W');
    expect(screen.getByText('Game 2')).toBeTruthy();
    await setGame(2, 'W');
    expect(screen.queryByText('Game 3')).toBeNull(); // 2-0
  });

  test.each([
    ['Bye', ['W'], '1-0'],
    ['No show', ['W'], '1-0'],
    ['ID', ['T'], '0-0-1'],
  ])('%s stores the website result %j and counts toward the record as %s', async (reason, result, record) => {
    fake.seed('tournaments', [T1]);
    await openTournament();
    await pressText('Add round 1');
    await waitForRoute('/round-edit');
    await pressLabel('segment ' + reason);
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');
    expect(writesTo('tournament rounds', 'insert')[0].values).toMatchObject({ result, match_end_reason: reason, round_num: 1 });
    expect(await screen.findByText(record)).toBeTruthy();
    expect(screen.getByText(reason)).toBeTruthy();
  });

  test('edit a round: prefilled, same update as the website (eq id + tournament), letters and record update', async () => {
    fake.seed('tournaments', [T1]);
    fake.seed('tournament rounds', [round(1, ['W', 'W'])]);
    await openTournament();
    await pressLabel(/^Round 1, /);
    await waitForRoute('/round-edit');
    expect(screen.getAllByText('Save')).toHaveLength(1);
    await setGame(2, 'L'); // W L -> game 3 appears
    await setGame(3, 'L');
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');
    expect(writesTo('tournament rounds', 'update')).toEqual([
      { table: 'tournament rounds', op: 'update', values: { result: ['W', 'L', 'L'], deck: 'gardevoir', match_end_reason: null, turn_orders: ['1', '1'] }, filters: [['id.in', ['r-1']], ['tournament', 't-1']] },
    ]);
    expect(await screen.findByText('WLL')).toBeTruthy();
    expect(screen.getByText('0-1')).toBeTruthy();
  });

  test('edit a round opponent deck', async () => {
    fake.seed('tournaments', [T1]);
    fake.seed('tournament rounds', [round(1, ['W'])]);
    await renderApp({ pathname: '/round-edit', params: { tournamentId: 't-1', roundId: 'r-1' } });
    await pressText(archetypeLabel('gardevoir'));
    await pressLabel(/^Remove /);
    await pickDeck('raging-bolt', 'ogerpon');
    await waitForRoute('/round-edit');
    await pressText('Save');
    await waitFor(() => expect(fake.rows('tournament rounds')[0].deck).toBe('raging-bolt,ogerpon'));
  });

  test('delete a round, then the next round number is one past the highest (website nextRoundNumber), no conflict', async () => {
    fake.seed('tournaments', [T1]);
    fake.seed('tournament rounds', [round(1, ['W']), round(2, ['L']), round(3, ['W'])]);
    await openTournament();
    await pressLabel(/^Delete: Round 2, /);
    await waitFor(() => expect(fake.rows('tournament rounds').map((r) => r.round_num)).toEqual([1, 3]));
    expect(writesTo('tournament rounds', 'delete')[0].filters).toEqual([['id.in', ['r-2']], ['tournament', 't-1']]);
    expect(await screen.findByText('2-0')).toBeTruthy();
    await pressText('Add round 4');
    await waitForRoute('/round-edit');
    await pressLabel('segment Bye');
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');
    expect(writesTo('tournament rounds', 'insert')[0].values).toMatchObject({ round_num: 4 });
  });

  test('another device saved this round number first: conflict notice, nothing overwritten', async () => {
    fake.seed('tournaments', [T1]);
    await openTournament();
    await pressText('Add round 1');
    await waitForRoute('/round-edit');
    fake.seed('tournament rounds', [round(1, ['L'], 'lugia', { id: 'from-phone-2' })]);
    await pressLabel('segment Bye');
    await pressText('Save');
    expect(await screen.findByText('Round already saved')).toBeTruthy();
    expect(nav.top.pathname).toBe('/round-edit');
    expect(fake.rows('tournament rounds')).toHaveLength(1);

    // The draft moves to the next free number, so saving again adds it instead of conflicting forever.
    expect(await screen.findByText('Round 2')).toBeTruthy();
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');
    expect(fake.rows('tournament rounds').map((r) => [r.id, r.round_num])).toEqual([['from-phone-2', 1], [expect.any(String), 2]]);
    expect(writesTo('tournament rounds', 'insert').at(-1)?.values).toMatchObject({ round_num: 2 });
  });

  describe('exact copies of a round saved twice (feedback 906-1044)', () => {
    // A real production tournament (ids and times anonymized): rounds 1, 2 and 4 were saved again
    // about 4.5 minutes later; round 3 was saved again with a more specific opponent deck; round 5 is a bye.
    const at = (seconds: number) => new Date(Date.UTC(2026, 10, 14, 15, 0, seconds)).toISOString();
    const saved = (id: string, n: number, result: string[], deck: string | null, turns: string[], seconds: number, reason: string | null = null) =>
      round(n, result, deck, { id, turn_orders: turns, created_at: at(seconds), match_end_reason: reason });
    const prodPattern = () => [
      saved('r1', 1, ['W', 'W'], 'zoroark', ['2', '2'], 0),
      saved('r1-copy', 1, ['W', 'W'], 'zoroark', ['2', '2'], 273),
      saved('r2', 2, ['L', 'W', 'W'], 'lopunny-mega,dudunsparce', ['2', '1', '2'], 74),
      saved('r2-copy', 2, ['L', 'W', 'W'], 'lopunny-mega,dudunsparce', ['2', '1', '2'], 345),
      saved('r3', 3, ['L', 'W', 'W'], 'raging-bolt,ogerpon', ['2', '1', '2'], 163),
      saved('r3-other-deck', 3, ['L', 'W', 'W'], 'raging-bolt,ogerpon-wellspring', ['2', '1', '2'], 370),
      saved('r4', 4, ['L', 'W', 'L'], 'slowbro,kangaskhan-mega', ['2', '1', '2'], 223),
      saved('r4-copy', 4, ['L', 'W', 'L'], 'slowbro,kangaskhan-mega', ['2', '1', '2'], 392),
      saved('r5', 5, [], null, [], 468, 'Bye'),
    ];
    const roundNumbers = () => screen.getAllByLabelText(/^Round \d/).map((e) => e.props.accessibilityLabel.match(/^Round (\d+)/)[1]);

    test('list record counts each round once (6-2-1 with the copies)', async () => {
      fake.seed('tournaments', [T1]);
      fake.seed('tournament rounds', prodPattern());
      await renderApp('/tournaments');
      expect(await screen.findByLabelText('Las Vegas Regionals, ' + archetypeLabel('dragapult') + ', 4-1-1')).toBeTruthy();
      expect(screen.queryByText('6-2-1')).toBeNull();
    });

    test('detail hides the copies and keeps the same-number round with a different deck', async () => {
      fake.seed('tournaments', [T1]);
      fake.seed('tournament rounds', prodPattern());
      await openTournament();
      expect(await screen.findByText('4-1-1')).toBeTruthy();
      expect(roundNumbers()).toEqual(['1', '2', '3', '3', '4', '5']);
      expect(fake.writes).toEqual([]);
    });

    test('deleting a round deletes its hidden copies, so it does not come back', async () => {
      fake.seed('tournaments', [T1]);
      fake.seed('tournament rounds', prodPattern());
      await openTournament();
      await pressLabel(/^Delete: Round 1, /);
      await waitFor(() => expect(fake.rows('tournament rounds').map((r) => r.id)).toEqual(['r2', 'r2-copy', 'r3', 'r3-other-deck', 'r4', 'r4-copy', 'r5']));
      expect(writesTo('tournament rounds', 'delete')[0].filters).toEqual([['id.in', ['r1', 'r1-copy']], ['tournament', 't-1']]);
      expect(await screen.findByText('3-1-1')).toBeTruthy();
      expect(roundNumbers()).toEqual(['2', '3', '3', '4', '5']);
    });

    test('editing a round updates its hidden copies, so none reappears with the old result', async () => {
      fake.seed('tournaments', [T1]);
      fake.seed('tournament rounds', prodPattern());
      await openTournament();
      await pressLabel(/^Round 4, /);
      await waitForRoute('/round-edit');
      await setGame(3, 'W');
      await pressText('Save');
      await waitForRoute('/tournaments/[id]');
      expect(writesTo('tournament rounds', 'update')[0].filters).toEqual([['id.in', ['r4', 'r4-copy']], ['tournament', 't-1']]);
      expect(fake.rows('tournament rounds').filter((r) => r.round_num === 4).map((r) => r.result)).toEqual([['L', 'W', 'W'], ['L', 'W', 'W']]);
      expect(await screen.findByText('5-0-1')).toBeTruthy();
      expect(roundNumbers()).toEqual(['1', '2', '3', '3', '4', '5']);
    });

    test('a same-number round with a different deck is deleted on its own', async () => {
      fake.seed('tournaments', [T1]);
      fake.seed('tournament rounds', prodPattern());
      await openTournament();
      await screen.findByText('4-1-1');
      const label = 'Round 3, ' + archetypeLabel('raging-bolt,ogerpon-wellspring') + ', L W W';
      await press(screen.getAllByLabelText(/^Delete: Round 3, /).find((e) => e.props.accessibilityLabel.endsWith(label))!);
      await waitFor(() => expect(writesTo('tournament rounds', 'delete')[0]?.filters).toEqual([['id.in', ['r3-other-deck']], ['tournament', 't-1']]));
      expect(fake.rows('tournament rounds').some((r) => r.id === 'r3')).toBe(true);
    });
  });

  test('tournament not found', async () => {
    await openTournament('missing');
    expect(await screen.findByText('Tournament not found')).toBeTruthy();
  });
});

void within;
