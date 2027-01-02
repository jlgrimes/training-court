/**
 * Battle log flows: import (paste -> review -> save), view list + detail, edit decks, delete.
 * The parser and deck detector are packages/core (the website's battle-log utils re-export the same
 * functions), so the expected values below come from the same code path the website runs.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { currentLogFormat, defaultLogFormat, getBattleLogMetadataFromLog, logFormats, parseBattleLog } from '@training-court/core';
import { act, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { DEMO_LOG } from '@/data/demo-log';
import { importRequests } from '@/features/logs/import-events';
import { showLogMenu } from '@/features/logs/log-detail';
import { FORMAT_KEY } from '@/features/logs/quick-import';
import { logMeta } from '@/features/logs/log-header';
import { archetypeLabel } from '@/ui';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { chooseFromActionSheet, layoutLogDetail, pickDeck, pressLabel, pressText, type, waitForRoute, writesTo } from '../test/helpers';
import { nav } from '../test/nav';

const ME = 'Bassoonboy135';
const OPP = 'Oyauguru';
/** Row buttons (not their Edit: / Delete: actions). */
const ROW = /^(?!Edit: |Delete: ).* versus /;
const parsed = parseBattleLog(DEMO_LOG, '', '', '', '', null);
const meta = getBattleLogMetadataFromLog(parsed, ME);

beforeEach(() => fake.reset());

async function pasteLog(text: string) {
  await pressText('Enter manually');
  await type(await screen.findByPlaceholderText('Paste PTCGL log here'), text);
}

describe('import a battle log', () => {
  test('the fixture parses the way the website parses it', () => {
    expect(parsed.players.map((p) => p.name).sort()).toEqual([ME, OPP].sort());
    expect(meta.result).toMatch(/^[WL]$/);
    expect(meta.turn_order).toMatch(/^[12]$/);
    expect(meta.archetype).toBeTruthy();
  });

  test('paste, pick player, review detected decks, save: same insert as the website AddBattleLogInput', async () => {
    await renderApp('/import-log');
    await pasteLog(DEMO_LOG);

    expect(await screen.findByText('Review battle log')).toBeTruthy();
    expect(screen.getByText(new RegExp(ME + ' vs ' + OPP + '|' + OPP + ' vs ' + ME))).toBeTruthy();
    expect(screen.getByText(parsed.sections.length - 1 + ' turns')).toBeTruthy();

    // No saved username yet: nothing preselected, so Save is disabled until a player is picked.
    expect(screen.queryByLabelText(/^Your deck: /)).toBeNull();
    await pressLabel('segment ' + ME);

    // Deck detection (ordered first-match detector) fills both decks.
    expect(await screen.findByLabelText(new RegExp('^Your deck: ' + archetypeLabel(meta.archetype!)))).toBeTruthy();
    expect(screen.getByText(meta.turn_order === '1' ? 'Went first' : 'Went second')).toBeTruthy();

    await pressLabel('Format -> ' + logFormats[0]);
    await pressText('Save');

    await waitForRoute('/logs/[id]');
    const [insert] = writesTo('logs', 'insert');
    expect(insert.values).toEqual({
      user: USER.id,
      archetype: meta.archetype,
      opp_archetype: meta.opp_archetype || null,
      decklist_id: null,
      log: DEMO_LOG,
      turn_order: meta.turn_order,
      result: meta.result,
      format: logFormats[0],
    });
    // Like the website, the picked player becomes the saved PTCGL username.
    expect(writesTo('user data', 'update')[0]).toMatchObject({ values: { live_screen_name: ME }, filters: [['id', USER.id]] });
    expect(nav.top.params.id).toBe(fake.rows('logs')[0].id);

    // Detail page shows the saved game.
    // The saved log opens on the website's Replay tab.
    expect(await screen.findByTestId('log-detail-body')).toBeTruthy();
    // The meta line is the nav header's subtitle (the header isn't rendered in these tests).
    expect(logMeta(fake.rows('logs')[0] as never, parsed)).toMatch(new RegExp(logFormats[0] + ' · ' + (parsed.sections.length - 1) + ' turns'));
  });

  test('saved username is preselected (case-insensitive like the website), format defaults to the current format', async () => {
    await renderApp('/import-log', { screenName: ME.toLowerCase() });
    await pasteLog(DEMO_LOG);
    await screen.findByText('Review battle log');
    expect(await screen.findByLabelText(/^Your deck: /)).toBeTruthy();
    // The picker shows the format that will be saved instead of "None".
    expect(screen.getByText('Format: ' + currentLogFormat)).toBeTruthy();
    await pressText('Save');
    await waitForRoute('/logs/[id]');
    expect(writesTo('logs', 'insert')[0].values).toMatchObject({ result: meta.result, format: currentLogFormat });
    expect(await AsyncStorage.getItem(FORMAT_KEY)).toBe(currentLogFormat);
  });

  test('changing the detected deck before saving stores the picked deck', async () => {
    await renderApp('/import-log', { screenName: ME });
    await pasteLog(DEMO_LOG);
    await pressLabel(/^Your deck: /);
    await pressLabel(/^Remove /); // clear the detected sprite(s)
    await pickDeck('gardevoir');
    await waitForRoute('/import-log');
    await pressText('Save');
    await waitForRoute('/logs/[id]');
    expect(writesTo('logs', 'insert')[0].values?.archetype).toMatch(/gardevoir/);
  });

  test('locking remembers sprite edits, and unlocking preserves the current review only', async () => {
    await renderApp('/import-log', { screenName: ME });
    await pasteLog(DEMO_LOG);
    await pressLabel('Lock this deck');
    await pressLabel(/^Your deck: /);
    await pressLabel(/^Remove /);
    await pickDeck('gardevoir');
    await waitForRoute('/import-log');
    const key = 'ptcg-log-archetype-' + USER.id;
    expect(JSON.parse((await AsyncStorage.getItem(key))!).archetype).toMatch(/gardevoir/);
    await pressLabel('Unlock this deck');
    expect(await AsyncStorage.getItem(key)).toBeNull();
    await pressText('Save');
    await waitForRoute('/logs/[id]');
    expect(writesTo('logs', 'insert')[0].values?.archetype).toMatch(/gardevoir/);
  });

  test('a non-log and a truncated log show the parse error and save nothing', async () => {
    await renderApp('/import-log');
    await pasteLog('hello world');
    expect(await screen.findByText("We couldn't read your battle log.")).toBeTruthy();
    expect(screen.getByText("That doesn't look like a PTCGL battle log.")).toBeTruthy();
    await pressText('Clear');
    await pasteLog('Setup\nBassoonboy135 chose tails');
    expect(await screen.findByText(/It looks cut off/)).toBeTruthy();
    expect(fake.writes).toEqual([]);
  });

  test('insert failure shows the error and keeps the review open', async () => {
    await renderApp('/import-log', { screenName: ME });
    await pasteLog(DEMO_LOG);
    fake.failNext = { table: 'logs', op: 'insert', message: 'network down' };
    await pressText('Save');
    expect(await screen.findByText(/network down/)).toBeTruthy();
    expect(nav.top.pathname).toBe('/import-log');
  });
});

describe('format of a new log (feedback #1090)', () => {
  test('current format is the newest log format, shared with the website', () => {
    expect(currentLogFormat).toBe(logFormats[0]);
    expect(defaultLogFormat(null)).toBe(currentLogFormat);
    expect(defaultLogFormat('Standard')).toBe(currentLogFormat); // legacy placeholder, not a real format
    expect(defaultLogFormat(logFormats[1])).toBe(currentLogFormat); // rotation replaced by a newer set
    expect(defaultLogFormat('Expanded')).toBe('Expanded');
  });

  async function quickImport() {
    await screen.findByText('No battle logs yet');
    jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce(DEMO_LOG);
    await act(async () => importRequests.emit());
    await waitFor(() => expect(writesTo('logs', 'insert')).toHaveLength(1));
    // Saved straight from the clipboard: no review sheet where a format could have been picked.
    expect(nav.top.pathname).toBe('/');
    return writesTo('logs', 'insert')[0].values;
  }

  test('one-tap import with a known username saves the current format, not "Standard"', async () => {
    await renderApp('/', { screenName: ME });
    expect(await quickImport()).toMatchObject({ result: meta.result, format: currentLogFormat });
  });

  test('one-tap import uses the locked sprites and still detects the opponent', async () => {
    await AsyncStorage.setItem('ptcg-log-archetype-' + USER.id, JSON.stringify({ archetype: 'gardevoir', decklistId: null }));
    await renderApp('/', { screenName: ME });
    expect(await quickImport()).toMatchObject({ archetype: 'gardevoir', opp_archetype: meta.opp_archetype, decklist_id: null });
  });

  test('one-tap import keeps a remembered Expanded pick', async () => {
    await AsyncStorage.setItem(FORMAT_KEY, 'Expanded');
    await renderApp('/', { screenName: ME });
    expect(await quickImport()).toMatchObject({ format: 'Expanded' });
  });

  test('a remembered pick from an older rotation rolls forward to the current format', async () => {
    await AsyncStorage.setItem(FORMAT_KEY, logFormats[1]);
    await renderApp('/', { screenName: ME });
    expect(await quickImport()).toMatchObject({ format: currentLogFormat });
  });

  test('the review sheet preselects a remembered Expanded pick', async () => {
    await AsyncStorage.setItem(FORMAT_KEY, 'Expanded');
    await renderApp('/import-log', { screenName: ME });
    await pasteLog(DEMO_LOG);
    expect(await screen.findByText('Format: Expanded')).toBeTruthy();
    await pressText('Save');
    await waitForRoute('/logs/[id]');
    expect(writesTo('logs', 'insert')[0].values).toMatchObject({ format: 'Expanded' });
  });
});

describe('battle log list, detail, edit, delete', () => {
  const seedLogs = () =>
    fake.seed('logs', [
      { id: 'log-a', user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', format: 'Standard', decklist_id: null, notes: null, log: DEMO_LOG, created_at: new Date().toISOString() },
      { id: 'log-b', user: USER.id, archetype: 'dragapult', opp_archetype: 'charizard,pidgeot', result: 'L', turn_order: '2', format: 'Standard', decklist_id: null, notes: 'misplayed T2', log: DEMO_LOG, created_at: new Date(Date.now() - 60_000).toISOString() },
      { id: 'other', user: 'someone-else', archetype: 'lugia', opp_archetype: 'lugia', result: 'W', turn_order: '1', format: 'Standard', log: DEMO_LOG },
    ]);

  test('list shows only my games, newest first, with result and opponent', async () => {
    seedLogs();
    const reads = jest.spyOn(fake, 'from');
    await renderApp('/');
    const rows = await screen.findAllByLabelText(ROW);
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual([
      archetypeLabel('dragapult') + ' versus ' + archetypeLabel('gardevoir') + ', win',
      archetypeLabel('dragapult') + ' versus ' + archetypeLabel('charizard,pidgeot') + ', loss',
    ]);
    expect(screen.getByText(/2 games/)).toBeTruthy();
    expect(screen.getByText(/Went first/)).toBeTruthy();
    const logReads = reads.mock.calls.filter(([table]) => table === 'logs');
    reads.mockRestore();
    expect(logReads).toHaveLength(1);
    expect(screen.queryByTestId('log-detail-body')).toBeNull();
  });

  test('open a log: matchup, meta, notes and turn timeline', async () => {
    seedLogs();
    await renderApp('/');
    await pressLabel(new RegExp('^' + archetypeLabel('dragapult') + ' versus ' + archetypeLabel('charizard,pidgeot')));
    await waitForRoute('/logs/[id]');
    expect(nav.top.params.id).toBe('log-b');
    expect(logMeta(fake.rows('logs').find((l) => l.id === 'log-b') as never, parsed)).toMatch(/Went second · Standard/);
    // No tabs: the board and the log feed share the page; the whole log opens from "All turns".
    expect(screen.queryByLabelText('segment Notes')).toBeNull();
    await layoutLogDetail();
    expect(await screen.findByTestId('replay-feed', {}, { timeout: 8000 })).toBeTruthy();
    await pressLabel('All turns');
    expect(await screen.findByText('Done')).toBeTruthy();
    // More menu (three dots): Notes opens the notes sheet with the saved note; Edit decks opens the deck sheet.
    const sheet = chooseFromActionSheet(1);
    await act(async () => showLogMenu('log-b'));
    await waitForRoute('/notes-edit');
    expect(nav.top.params).toMatchObject({ kind: 'log', id: 'log-b' });
    expect((await screen.findByLabelText('Notes')).props.value).toBe('misplayed T2');
    sheet.mockRestore();
    const decks = chooseFromActionSheet(0);
    await act(async () => showLogMenu('log-b'));
    await waitForRoute('/log-decks');
    decks.mockRestore();
  });

  test('edit decks: same update as the website BattleLogEditButton, list updates', async () => {
    seedLogs();
    await renderApp('/');
    await pressLabel(new RegExp('^Edit: .*' + archetypeLabel('gardevoir')));
    await waitForRoute('/log-decks');
    // Wait for the log to load: tapping sooner opens the picker without the saved deck.
    await pressLabel("Opponent's deck: " + archetypeLabel('gardevoir'));
    await pressLabel(/^Remove /);
    await pickDeck('lugia', 'archeops');
    await waitForRoute('/log-decks');
    await pressText('Save');
    await waitForRoute('/');
    expect(writesTo('logs', 'update')[0]).toEqual({ table: 'logs', op: 'update', values: { archetype: 'dragapult', opp_archetype: 'lugia,archeops' }, filters: [['id', 'log-a']] });
    expect(await screen.findByLabelText(new RegExp('^' + archetypeLabel('dragapult') + ' versus ' + archetypeLabel('lugia,archeops')))).toBeTruthy();
  });

  test('delete a log removes it from the list and the database', async () => {
    seedLogs();
    await renderApp('/');
    await pressLabel(new RegExp('^Delete: .*' + archetypeLabel('gardevoir')));
    await waitFor(() => expect(fake.rows('logs').map((l) => l.id)).toEqual(['log-b', 'other']));
    expect(writesTo('logs', 'delete')[0].filters).toEqual([['id', 'log-a']]);
    await waitFor(() => expect(screen.queryAllByLabelText(ROW)).toHaveLength(1));
  });

  test('empty state when there are no logs', async () => {
    await renderApp('/');
    expect(await screen.findByText('No battle logs yet')).toBeTruthy();
  });

  test('empty account names the signed-in email and offers a different one (feedback #1088)', async () => {
    await renderApp('/');
    expect(await screen.findByText('No battle logs yet')).toBeTruthy();
    expect(screen.getByText('Signed in as ' + USER.email)).toBeTruthy();
    await pressText('Sign in with a different email');
    expect(await screen.findByTestId('sign-in-email')).toBeTruthy();
  });

  test('no account hint once the list has logs', async () => {
    seedLogs();
    await renderApp('/');
    await waitFor(() => expect(screen.queryAllByLabelText(ROW).length).toBeGreaterThan(0));
    expect(screen.queryByTestId('account-hint')).toBeNull();
  });

  test('a missing log shows not found', async () => {
    await renderApp({ pathname: '/logs/[id]', params: { id: 'nope' } });
    expect(await screen.findByText('Log not found')).toBeTruthy();
  });
});
