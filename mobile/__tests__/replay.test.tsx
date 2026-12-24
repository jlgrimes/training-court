/**
 * Replay: the native replay viewer on the battle log page (board over a rolling log feed), driven by the shared replay engine
 * (packages/core/src/replay, the same code as the website's Replay tab).
 */
import { buildBattleLogReplay, collectReplayCardEvidence, groupReplayHand, knownReplayCards, parseBattleLog, replayCardKey } from '@training-court/core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { DEMO_LOG } from '@/data/demo-log';
import { cardImageUrl } from '@/features/replay/card-images';
import { TransportHostContext } from '@/features/replay/replay-transport';
import { FEED_ITEM } from '@/features/replay/replay-feed';
import { loadReplaySettings, setReplaySettings } from '@/features/replay/replay-settings';
import { ReplayPlayer } from '@/features/replay/replay-viewer';
import { actionTitle, frameAt, nextFrame, nextTurnFrame, prevTurnFrame, turnHeading, turnLabel, turnMarkers } from '@/features/replay/replay-model';
import { track } from '@/lib/analytics';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { layoutLogDetail, pressLabel } from '../test/helpers';

jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));

const ME = 'Bassoonboy135';
const parsed = parseBattleLog(DEMO_LOG, 'log-a', '2026-03-01T10:00:00Z', 'dragapult', 'gardevoir', ME, 'SVI-MEG', null);
const replay = buildBattleLogReplay(parsed, ME);
const N = replay.frames.length;

beforeEach(async () => {
  fake.reset();
  // Paused, so a test only moves when it presses something. The settings tests turn auto play back on.
  await setReplaySettings({ autoPlay: false, speed: 1 });
});

/** Fast forward / rewind jump by turn, so reaching either end takes a few presses. */
async function pressUntilDisabled(label: string) {
  for (let i = 0; i < N && !screen.getByLabelText(label).props.accessibilityState.disabled; i++) await pressLabel(label);
}

async function openLog() {
  const me = parsed.players.find((p) => p.name === ME)!;
  fake.seed('logs', [{ id: 'log-a', user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: me.result, turn_order: '1', format: 'SVI-MEG', decklist_id: null, notes: null, log: DEMO_LOG }]);
  await renderApp({ pathname: '/logs/[id]', params: { id: 'log-a' } });
  await layoutLogDetail();
  expect(await screen.findByLabelText('Replay board', {}, { timeout: 8000 })).toBeTruthy();
}

const feedAt = () => screen.getByTestId('replay-feed').props.accessibilityValue.now as number;

async function swipeFeedTo(i: number) {
  const feed = screen.getByTestId('replay-feed');
  await act(async () => {
    fireEvent(feed, 'scrollBeginDrag', { nativeEvent: { contentOffset: { x: 0, y: 0 } } });
    fireEvent.scroll(feed, { nativeEvent: { contentOffset: { x: 0, y: i * FEED_ITEM }, contentSize: { width: 360, height: N * FEED_ITEM }, layoutMeasurement: { width: 360, height: 150 } } });
    fireEvent(feed, 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 0, y: i * FEED_ITEM } } });
  });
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

  test('fast forward jumps to the start of the next turn (last frame after the last turn); rewind goes back by turn', () => {
    const markers = turnMarkers(replay.frames);
    const starts = markers.map((m) => m.frameIndex);
    expect(nextTurnFrame(markers, 0, N)).toBe(starts[1]);
    expect(nextTurnFrame(markers, starts[1] + 1, N)).toBe(starts[2]);
    expect(nextTurnFrame(markers, starts[starts.length - 1], N)).toBe(N - 1);
    expect(prevTurnFrame(markers, starts[2] + 1)).toBe(starts[2]);
    expect(prevTurnFrame(markers, starts[2])).toBe(starts[1]);
    expect(prevTurnFrame(markers, 0)).toBe(0);
  });

  test('card lookups: distinct known cards, grouped hand, website-relative art made absolute', () => {
    const cards = knownReplayCards(replay);
    expect(cards.length).toBeGreaterThan(5);
    expect(new Set(cards.map(replayCardKey)).size).toBe(cards.length);
    const c = { id: 'a', name: 'Dreepy', known: true };
    expect(groupReplayHand([c, { ...c, id: 'b' }, { id: 'c', name: 'Rare Candy', known: true }]).map((g) => g.count)).toEqual([2, 1]);
    expect(cardImageUrl({ id: 'x', name: 'x', imageUrl: '/images/replay/mee-005.webp' })).toBe('https://www.trainingcourt.app/images/replay/mee-005.webp');
    expect(cardImageUrl({ id: 'x', name: 'x', imageUrl: 'https://cdn/x.png', imageUrlHiRes: 'https://cdn/x-hi.png' }, true)).toBe('https://cdn/x-hi.png');
    expect(cardImageUrl(null)).toBeUndefined();
  });
});

describe('replay viewer (board over the log feed)', () => {
  test('no tabs: the setup board, both players, and the feed on the first action', async () => {
    await openLog();
    expect(screen.queryByLabelText('segment Replay')).toBeNull();
    for (const p of parsed.players) expect(screen.getAllByText(p.name).length).toBeGreaterThan(0);
    expect(screen.getAllByText(replay.frames[0].event.title).length).toBeGreaterThan(0);
    expect(feedAt()).toBe(1);
  });

  test('swiping the feed scrubs the board, with a haptic per action', async () => {
    await openLog();
    const haptic = require('expo-haptics').selectionAsync as jest.Mock;
    haptic.mockClear();
    await swipeFeedTo(5);
    expect(feedAt()).toBe(6);
    expect(haptic).toHaveBeenCalled();
    expect(screen.getAllByText(replay.frames[5].event.mulliganBonus ? /bonus cards/ : replay.frames[5].event.title).length).toBeGreaterThan(0);
  });

  test('the controls move the feed with the board: step, turn jumps (step icons) and play', async () => {
    await openLog();
    await pressLabel('Next');
    expect(feedAt()).toBe(2);
    await pressLabel('Previous');
    expect(feedAt()).toBe(1);
    await pressUntilDisabled('Fast forward');
    expect(feedAt()).toBe(N);
    await pressUntilDisabled('Rewind');
    expect(feedAt()).toBe(1);
  });

  test('speed toggles between 1x and 2x', async () => {
    await openLog();
    expect(screen.getByLabelText('Playback speed').props.accessibilityValue.text).toBe('1x');
    await pressLabel('Playback speed');
    expect(screen.getByLabelText('Playback speed').props.accessibilityValue.text).toBe('2x');
    await pressLabel('Playback speed');
    expect(screen.getByLabelText('Playback speed').props.accessibilityValue.text).toBe('1x');
  });

  test('card art comes from the website replay card lookup', async () => {
    await openLog();
    await waitFor(() => expect((globalThis.fetch as jest.Mock).mock.calls.some(([u]) => String(u) === 'https://www.trainingcourt.app/api/ptcg/cards/replay')).toBe(true), { timeout: 8000 });
    const [, init] = (globalThis.fetch as jest.Mock).mock.calls.find(([u]) => String(u).endsWith('/api/ptcg/cards/replay'))!;
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(body.cards.length).toBe(knownReplayCards(replay).length);
    expect(body.cards.length).toBeLessThanOrEqual(512);
    // The log's format lets the website pick a printing legal in that game; identified cards need no evidence.
    expect(body.format).toBe('SVI-MEG');
    expect(body.cards.every((card: { evidence?: unknown }) => card.evidence === undefined)).toBe(true);
  });

  test('name-only cards carry the moves the log shows, so the website can pick the printing used', () => {
    const named = DEMO_LOG.replace(/\([a-z0-9-]+_[a-z0-9]+(?:_m?ph)?\) /g, '');
    const evidence = collectReplayCardEvidence(buildBattleLogReplay(parseBattleLog(named, 'log-b', '2026-03-01T10:00:00Z', null, null, ME, 'SVI-MEG', null), ME));
    expect(evidence[replayCardKey({ name: 'Dragapult ex' })]?.moves).toEqual(expect.arrayContaining([{ name: 'Phantom Dive' }, { name: 'Jet Headbutt' }]));
    expect(evidence[replayCardKey({ name: 'Munkidori' })]?.moves).toEqual([{ name: 'Adrena-Brain' }]);
  });

  test("discard pile opens a sheet with that player's discards", async () => {
    await openLog();
    await pressUntilDisabled('Fast forward');
    const last = replay.frames[N - 1].board.players[ME];
    await pressLabel(ME + ': Discard (' + last.discard.length + ')');
    expect(await screen.findByText(ME + ': Discard (' + last.discard.length + ')', {}, { timeout: 8000 })).toBeTruthy();
    if (last.discard.length) expect(screen.getAllByLabelText(last.discard[0].name).length).toBeGreaterThan(0);
  });

  test('All turns opens the whole turn-by-turn log in a sheet', async () => {
    await openLog();
    await pressLabel('All turns');
    expect(await screen.findByText('Done')).toBeTruthy();
    expect(screen.getAllByText('Setup').length).toBeGreaterThan(1);
  });
});

describe('replay settings', () => {
  test('a player who never changed them gets auto play at 1x', async () => {
    await AsyncStorage.clear();
    await loadReplaySettings();
    await openLog();
    expect(screen.getByLabelText('Pause')).toBeTruthy();
    expect(screen.getByLabelText('Playback speed').props.accessibilityValue.text).toBe('1x');
    await waitFor(() => expect(feedAt()).toBeGreaterThan(1), { timeout: 8000 });
  });

  test('Profile changes how the next log opens, and the choice survives a restart', async () => {
    await setReplaySettings({ autoPlay: true, speed: 1 });
    const profile = await renderApp('/profile');
    const toggle = await screen.findByLabelText('Auto play on open');
    // The native switch reports its value under a different name on each platform.
    const isOn = () => { const { value, on } = screen.getByLabelText('Auto play on open').props; return value ?? on; };
    expect(isOn()).toBe(true);
    await act(async () => {
      fireEvent(toggle, 'change', { nativeEvent: { value: false } });
    });
    expect(isOn()).toBe(false);
    await pressLabel('Default speed -> 2x');
    expect(screen.getByText('Default speed: 2x')).toBeTruthy();
    expect(jest.mocked(track).mock.calls.filter(([, event]) => event === 'replay_settings_changed')).toHaveLength(2);
    await profile.unmount();

    await loadReplaySettings();
    await openLog();
    expect(screen.getByLabelText('Play')).toBeTruthy();
    expect(screen.getByLabelText('Playback speed').props.accessibilityValue.text).toBe('2x');
    // The button in the player changes this log only.
    await pressLabel('Playback speed');
    expect(JSON.parse((await AsyncStorage.getItem('tc.replay-settings.v1'))!)).toEqual({ autoPlay: false, speed: 2 });
  });
});

/** iOS 26: the log page draws the Apple Music style transport itself, as a glass surface at its bottom (not in the tab bar). */
describe('replay controls in the bottom surface of the log page', () => {
  test('controls render once, in the page surface, and drive the player', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = await render(
      <QueryClientProvider client={client}>
        <TransportHostContext.Provider value>
          <ReplayPlayer replay={replay} feed={{ height: 640, turns: parsed.sections }} />
        </TransportHostContext.Provider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getAllByLabelText('Play')).toHaveLength(1));
    // Apple Music style: the controls grouped, then the turn ("Turn 1", whose turn); no scrubber, no action text, no frame counter, no single-step buttons.
    expect(screen.queryByLabelText('Replay timeline')).toBeNull();
    expect(screen.getByLabelText(turnHeading(replay.frames[0].turnTitle).title)).toBeTruthy();
    expect(screen.queryByText('1/' + N)).toBeNull();
    expect(screen.queryByLabelText('Next')).toBeNull();
    expect(screen.queryByLabelText('Previous')).toBeNull();
    expect(screen.getAllByLabelText('Rewind')).toHaveLength(1);
    expect(screen.getByLabelText('Rewind')).toBeDisabled();
    // The speed button reads 1x and toggles to 2x and back.
    expect(screen.getByLabelText('Playback speed')).toHaveAccessibilityValue({ text: '1x' });
    await pressLabel('Playback speed');
    expect(screen.getByLabelText('Playback speed')).toHaveAccessibilityValue({ text: '2x' });
    expect(screen.getByText('2x')).toBeTruthy();
    await pressLabel('Playback speed');
    expect(screen.getByLabelText('Playback speed')).toHaveAccessibilityValue({ text: '1x' });
    // Fast forward jumps to the next turn, so rewind comes alive.
    await pressLabel('Fast forward');
    expect(screen.getByLabelText('Rewind')).not.toBeDisabled();
    const markers = turnMarkers(replay.frames);
    const turn = turnHeading(replay.frames[markers[1].frameIndex].turnTitle, markers.slice(0, 2).filter((m) => m.turnTitle.toLowerCase() !== 'setup').length);
    expect(turn.title).toBe('Turn 1');
    expect(screen.getByLabelText(turn.title + ', ' + turn.player)).toBeTruthy();
    expect(screen.queryByTestId('replay-turn-0')).toBeNull();
    // The surface belongs to the log page, so leaving the log (unmounting it) takes the controls with it.
    expect(screen.getByTestId('replay-controls-surface')).toBeTruthy();
    await view.unmount();
    expect(screen.queryByLabelText('Play')).toBeNull();
  });
});

