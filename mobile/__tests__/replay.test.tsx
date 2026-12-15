/**
 * Replay tab: the native replay viewer on the battle log page, driven by the shared replay engine
 * (packages/core/src/replay, the same code as the website's Replay (Beta) tab).
 */
import { buildBattleLogReplay, parseBattleLog, replayCardKey } from '@training-court/core';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { DEMO_LOG } from '@/data/demo-log';
import { cardImageUrl } from '@/features/replay/card-images';
import { frameAt, groupHand, knownCards, nextFrame, turnLabel, turnMarkers } from '@/features/replay/replay-model';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { press, pressLabel } from '../test/helpers';

const ME = 'Bassoonboy135';
const parsed = parseBattleLog(DEMO_LOG, 'log-a', '2026-03-01T10:00:00Z', 'dragapult', 'gardevoir', ME, 'SVI-MEG', null);
const replay = buildBattleLogReplay(parsed, ME);
const N = replay.frames.length;

beforeEach(() => fake.reset());

async function openLog() {
  const me = parsed.players.find((p) => p.name === ME)!;
  fake.seed('logs', [{ id: 'log-a', user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: me.result, turn_order: '1', format: 'SVI-MEG', decklist_id: null, notes: null, log: DEMO_LOG }]);
  await renderApp({ pathname: '/logs/[id]', params: { id: 'log-a' } });
  expect(await screen.findByLabelText('Replay board', {}, { timeout: 8000 })).toBeTruthy();
}

describe('replay model', () => {
  test('the shared engine reconstructs the demo log from my side', () => {
    expect(replay.perspectivePlayer).toBe(ME);
    expect(N).toBeGreaterThan(20);
    expect(Object.keys(replay.frames[N - 1].board.players).sort()).toEqual(parsed.players.map((p) => p.name).sort());
  });

  test('turn markers start at setup, one per turn, in order', () => {
    const markers = turnMarkers(replay.frames);
    expect(markers[0]).toMatchObject({ frameIndex: 0, label: 'Setup' });
    expect(markers.length).toBe(new Set(replay.frames.map((f) => f.sectionIndex)).size);
    expect(markers.map((m) => m.frameIndex)).toEqual([...markers.map((m) => m.frameIndex)].sort((a, b) => a - b));
    expect(turnLabel({ turnTitle: "Turn # 3 - Bassoonboy135's Turn" })).toBe('T3 Bassoonboy135');
  });

  test('scrubber and playback math', () => {
    expect(frameAt(0, 300, 11)).toBe(0);
    expect(frameAt(150, 300, 11)).toBe(5);
    expect(frameAt(999, 300, 11)).toBe(10);
    expect(frameAt(-5, 300, 11)).toBe(0);
    expect(frameAt(10, 0, 11)).toBe(0);
    expect(nextFrame(3, 5)).toBe(4);
    expect(nextFrame(4, 5)).toBeNull();
  });

  test('card lookups: distinct known cards, grouped hand, website-relative art made absolute', () => {
    const cards = knownCards(replay);
    expect(cards.length).toBeGreaterThan(5);
    expect(new Set(cards.map(replayCardKey)).size).toBe(cards.length);
    const c = { id: 'a', name: 'Dreepy', known: true };
    expect(groupHand([c, { ...c, id: 'b' }, { id: 'c', name: 'Rare Candy', known: true }]).map((g) => g.count)).toEqual([2, 1]);
    expect(cardImageUrl({ id: 'x', name: 'x', imageUrl: '/images/replay/mee-005.webp' })).toBe('https://www.trainingcourt.app/images/replay/mee-005.webp');
    expect(cardImageUrl({ id: 'x', name: 'x', imageUrl: 'https://cdn/x.png', imageUrlHiRes: 'https://cdn/x-hi.png' }, true)).toBe('https://cdn/x-hi.png');
    expect(cardImageUrl(null)).toBeUndefined();
  });
});

describe('replay viewer', () => {
  test('opens on the Replay (Beta) tab with the setup board and both players', async () => {
    await openLog();
    expect(screen.getByText('Frame 1/' + N)).toBeTruthy();
    expect(screen.getByLabelText('segment Replay (Beta)').props.accessibilityState.selected).toBe(true);
    for (const p of parsed.players) expect(screen.getAllByText(p.name).length).toBeGreaterThan(0);
    expect(screen.getAllByText(replay.frames[0].event.title).length).toBeGreaterThan(0);
  });

  test('step, jump to end and back to start', async () => {
    await openLog();
    await pressLabel('Next');
    expect(screen.getByText('Frame 2/' + N)).toBeTruthy();
    expect(screen.getByText(replay.frames[1].event.mulliganBonus ? /bonus cards/ : replay.frames[1].event.title)).toBeTruthy();
    await pressLabel('Previous');
    expect(screen.getByText('Frame 1/' + N)).toBeTruthy();
    await pressLabel('End');
    expect(screen.getByText('Frame ' + N + '/' + N)).toBeTruthy();
    expect(screen.getByLabelText('Next').props.accessibilityState.disabled).toBe(true);
    await pressLabel('Start');
    expect(screen.getByText('Frame 1/' + N)).toBeTruthy();
  });

  test('turn chips jump to the first action of that turn', async () => {
    await openLog();
    const markers = turnMarkers(replay.frames);
    const third = markers[Math.min(3, markers.length - 1)];
    await press(screen.getByTestId('replay-turn-' + third.sectionIndex));
    expect(screen.getByText('Frame ' + (third.frameIndex + 1) + '/' + N)).toBeTruthy();
  });

  test('timeline is adjustable for screen readers', async () => {
    await openLog();
    const timeline = screen.getByLabelText('Replay timeline');
    expect(timeline.props.accessibilityValue).toEqual({ min: 1, max: N, now: 1 });
    await act(async () => {
      fireEvent(timeline, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    });
    expect(screen.getByText('Frame 2/' + N)).toBeTruthy();
  });

  test('play advances on its own, pause stops it', async () => {
    await openLog();
    await pressLabel('Play');
    await waitFor(() => expect(screen.getByText('Frame 2/' + N)).toBeTruthy(), { timeout: 8000 });
    await pressLabel('Pause');
    const shown = screen.getByText(/^Frame \d+\//).props.children;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1600));
    });
    expect(screen.getByText(/^Frame \d+\//).props.children).toBe(shown);
  });

  test('action details show the original log lines and how sure the reconstruction is', async () => {
    await openLog();
    await pressLabel('End');
    await pressLabel(/^Action details: /);
    expect(screen.getByText('Reconstruction evidence')).toBeTruthy();
    expect(screen.getAllByText(/Observed|Inferred from the log|Ambiguous|Partial reconstruction/).length).toBeGreaterThan(0);
  });

  test('card art comes from the website replay card lookup', async () => {
    await openLog();
    await waitFor(() => expect((globalThis.fetch as jest.Mock).mock.calls.some(([u]) => String(u) === 'https://www.trainingcourt.app/api/ptcg/cards/replay')).toBe(true), { timeout: 8000 });
    const [, init] = (globalThis.fetch as jest.Mock).mock.calls.find(([u]) => String(u).endsWith('/api/ptcg/cards/replay'))!;
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(body.cards.length).toBe(knownCards(replay).length);
    expect(body.cards.length).toBeLessThanOrEqual(512);
  });

  test("discard pile opens a sheet with that player's discards", async () => {
    await openLog();
    await pressLabel('End');
    const last = replay.frames[N - 1].board.players[ME];
    await pressLabel(ME + ': Discard (' + last.discard.length + ')');
    expect(await screen.findByText(ME + ': Discard (' + last.discard.length + ')', {}, { timeout: 8000 })).toBeTruthy();
    if (last.discard.length) expect(screen.getAllByLabelText(last.discard[0].name).length).toBeGreaterThan(0);
  });

  test('the Log tab still shows the turn-by-turn timeline', async () => {
    await openLog();
    await pressLabel('segment Log');
    expect(await screen.findByText('Setup', {}, { timeout: 8000 })).toBeTruthy();
    expect(screen.queryByLabelText('Replay board')).toBeNull();
  });
});
