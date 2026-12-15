/**
 * Notes: battle log notes (website Notes dialog, logs.notes, max 500) and tournament notes
 * (website TournamentNotesDialog, tournaments.notes). Both are visible on their detail pages and editable.
 */
import { tournamentFormats } from '@training-court/core';
import { screen } from '@testing-library/react-native';

import { DEMO_LOG } from '@/data/demo-log';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { pressLabel, pressText, type, waitForRoute, writesTo } from '../test/helpers';
import { nav } from '../test/nav';

beforeEach(() => fake.reset());

const seedLog = (notes: string | null) =>
  fake.seed('logs', [{ id: 'log-a', user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', format: 'SVI-MEG', decklist_id: null, notes, log: DEMO_LOG }]);
const seedTournament = (notes: string | null) =>
  fake.seed('tournaments', [{ id: 't-1', user: USER.id, name: 'Vegas', date_from: '2026-03-14', date_to: '2026-03-15', category: 'regional', placement: null, format: tournamentFormats[0], notes, deck: 'dragapult' }]);

describe('battle log notes', () => {
  test('saved notes show on the log page', async () => {
    seedLog('Watch for Budew T1');
    await renderApp({ pathname: '/logs/[id]', params: { id: 'log-a' } });
    expect(await screen.findByText('Watch for Budew T1')).toBeTruthy();
    expect(screen.getByLabelText('Open notes: Watch for Budew T1')).toBeTruthy();
  });

  test('add a note: same update as the website Notes dialog, shown right away', async () => {
    seedLog(null);
    await renderApp({ pathname: '/logs/[id]', params: { id: 'log-a' } });
    expect(await screen.findByText('Add a note')).toBeTruthy();
    await pressLabel('Open notes');
    await waitForRoute('/notes-edit');
    expect(nav.top.params).toEqual({ kind: 'log', id: 'log-a' });
    await type(await screen.findByLabelText('Notes'), 'Mulligan twice, still won');
    expect(screen.getByText('25 / 500')).toBeTruthy();
    await pressText('Save');
    await waitForRoute('/logs/[id]');
    const [update] = writesTo('logs', 'update');
    expect(update.values).toEqual({ notes: 'Mulligan twice, still won' });
    expect(update.filters).toEqual([['id', 'log-a']]);
    expect(await screen.findByText('Mulligan twice, still won')).toBeTruthy();
  });

  test('editing keeps the 500-character limit and Save stays off until something changes', async () => {
    seedLog('old');
    await renderApp({ pathname: '/notes-edit', params: { kind: 'log', id: 'log-a' } });
    const input = await screen.findByLabelText('Notes');
    expect(input.props.maxLength).toBe(500);
    expect(input.props.value).toBe('old');
    await pressText('Save');
    expect(writesTo('logs', 'update')).toHaveLength(0);
  });

  test('a failed save keeps the sheet open with the website error', async () => {
    seedLog(null);
    await renderApp({ pathname: '/notes-edit', params: { kind: 'log', id: 'log-a' } });
    await type(await screen.findByLabelText('Notes'), 'x');
    fake.failNext = { table: 'logs', op: 'update', message: 'boom' };
    await pressText('Save');
    expect(await screen.findByText('Could not save notes. Please try again.')).toBeTruthy();
    expect(nav.top.pathname).toBe('/notes-edit');
  });
});

describe('tournament notes', () => {
  test('notes show on the tournament page and save like the website TournamentNotesDialog', async () => {
    seedTournament('Day 2: lots of Gardevoir');
    await renderApp({ pathname: '/tournaments/[id]', params: { id: 't-1' } });
    expect(await screen.findByText('Day 2: lots of Gardevoir')).toBeTruthy();
    await pressLabel('Open notes: Day 2: lots of Gardevoir');
    await waitForRoute('/notes-edit');
    expect(nav.top.params).toEqual({ kind: 'tournament', id: 't-1' });
    const input = await screen.findByLabelText('Notes');
    expect(input.props.maxLength).toBeUndefined();
    await type(input, 'Day 2: lots of Gardevoir. Tech Budew.');
    await pressText('Save');
    await waitForRoute('/tournaments/[id]');
    const [update] = writesTo('tournaments', 'update');
    expect(update.values).toEqual({ notes: 'Day 2: lots of Gardevoir. Tech Budew.' });
    expect(update.filters).toEqual([['id', 't-1']]);
    expect(await screen.findByText('Day 2: lots of Gardevoir. Tech Budew.')).toBeTruthy();
  });
});
