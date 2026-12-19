import { readFileSync } from 'fs';
import path from 'path';
import { getBattleLogMetadataFromLog } from '@/components/battle-logs/BattleLogInput/BattleLogInput.utils';
import { buildBattleLogReplay } from '@/components/battle-logs/Replay/battle-log-replay.utils';
import { getSuddenDeathPrizeCount, parseBattleLog } from '@/components/battle-logs/utils/battle-log.utils';

// A real Live log (players renamed, main game trimmed): the main game ends in a tie, then
// "Entering Sudden Death." and a second Setup start the Sudden Death game, which PlayerB concedes.
const SUDDEN_DEATH_LOG = readFileSync(path.join(__dirname, 'fixtures/sudden-death.txt'), 'utf8');
const CONCESSION = 'Opponent conceded. PlayerA wins.';
const PLAYED_ON = '2026-12-16 20:44:52+00';
const LEGACY_PLAYED_ON = '2026-11-20 18:00:00+00';

const endSuddenDeathWithPrizes = (prizeLine: string, ending: string) => SUDDEN_DEATH_LOG.replace(CONCESSION, [
  '',
  "PlayerA's Turn",
  'PlayerA drew Budew.',
  "PlayerA's Dragapult ex used Phantom Dive on PlayerB's Talonflame ex for 200 damage.",
  "PlayerB's Talonflame ex was Knocked Out!",
  prizeLine,
  "A card was added to PlayerA's hand.",
  `${ending} PlayerA wins.`,
].join('\n'));

const parse = (log: string, playedOn: string) => parseBattleLog(log, 'sd', playedOn, null, null, 'PlayerA');
const suddenDeathStart = (log: ReturnType<typeof parse>) => log.sections.findIndex((section) => section.game === 1);

describe('Sudden Death logs', () => {
  it('starts the Sudden Death game in its own Setup section', () => {
    const log = parse(SUDDEN_DEATH_LOG, PLAYED_ON);
    const start = suddenDeathStart(log);

    expect(start).toBeGreaterThan(1);
    expect(log.sections[start - 1].body).toMatch(/Entering Sudden Death\.$/);
    expect(log.sections[start - 1].body).not.toContain('Setup');
    expect(log.sections[start]).toMatchObject({ turnTitle: 'Setup', player: '' });
    expect(log.sections[start].body).toMatch(/^Setup\nPlayerA chose tails/);
    expect(log.sections.slice(0, start).every((section) => section.game === undefined)).toBe(true);
    expect(log.sections.slice(start).every((section) => section.game === 1)).toBe(true);
  });

  it('keeps the winner and the main game turn order', () => {
    const log = parse(SUDDEN_DEATH_LOG, PLAYED_ON);

    expect(log.winner).toBe('PlayerA');
    expect(getBattleLogMetadataFromLog(log, 'PlayerA')).toMatchObject({ result: 'W', turn_order: '1' });
    expect(getBattleLogMetadataFromLog(log, 'PlayerB')).toMatchObject({ result: 'L', turn_order: '2' });
  });

  it('gives the Sudden Death game its own Prize cards instead of carrying the main game over', () => {
    const log = parse(SUDDEN_DEATH_LOG, PLAYED_ON);
    const start = suddenDeathStart(log);

    expect(log.sections[start - 1].prizesAfterTurn).toEqual({ PlayerA: 4, PlayerB: 4 });
    // Live now plays a six-Prize tiebreaker under the "Sudden Death" name.
    expect(log.sections[start].prizesAfterTurn).toEqual({ PlayerA: 6, PlayerB: 6 });
    expect(log.sections.at(-1)!.prizesAfterTurn).toEqual({ PlayerA: 6, PlayerB: 6 });
  });

  it('uses one Prize card for Sudden Death games played under the old rules', () => {
    const log = parse(endSuddenDeathWithPrizes('PlayerA took a Prize card.', 'All Prize cards taken.'), LEGACY_PLAYED_ON);
    const start = suddenDeathStart(log);

    expect(log.sections[start].prizesAfterTurn).toEqual({ PlayerA: 1, PlayerB: 1 });
    expect(log.sections.at(-1)!.prizesAfterTurn).toEqual({ PlayerA: 0, PlayerB: 1 });
  });

  it('recognizes a six-Prize tiebreaker from the Prize cards taken, whatever the date', () => {
    const log = parse(endSuddenDeathWithPrizes('PlayerA took 2 Prize cards.', 'Your opponent has fewer Prize cards.'), LEGACY_PLAYED_ON);

    expect(log.sections[suddenDeathStart(log)].prizesAfterTurn).toEqual({ PlayerA: 6, PlayerB: 6 });
    expect(log.sections.at(-1)!.prizesAfterTurn).toEqual({ PlayerA: 4, PlayerB: 6 });
  });

  it('treats a log without a date (being imported now) as following the current rules', () => {
    expect(getSuddenDeathPrizeCount([], ['PlayerA', 'PlayerB'], 'en', '')).toBe(6);
    expect(getSuddenDeathPrizeCount([], ['PlayerA', 'PlayerB'], 'en', '2026-12-13T23:00:00Z')).toBe(1);
  });

  it('splits Windows line endings the same way', () => {
    const log = parse(SUDDEN_DEATH_LOG.replace(/\n/g, '\r\n'), PLAYED_ON);
    const start = suddenDeathStart(log);

    expect(log.sections).toHaveLength(parse(SUDDEN_DEATH_LOG, PLAYED_ON).sections.length);
    expect(log.sections[start]).toMatchObject({ turnTitle: 'Setup', prizesAfterTurn: { PlayerA: 6, PlayerB: 6 } });
  });

  it('replays the Sudden Death game on a fresh board', () => {
    const log = parse(SUDDEN_DEATH_LOG, PLAYED_ON);
    const start = suddenDeathStart(log);
    const replay = buildBattleLogReplay(log, 'PlayerA');
    const lastMainFrame = [...replay.frames].reverse().find((frame) => frame.sectionIndex === start - 1)!;
    const firstFrame = replay.frames.find((frame) => frame.sectionIndex === start)!;
    const activeSet = replay.frames.find((frame) => frame.sectionIndex === start && frame.event.title === 'PlayerB played Mega Kangaskhan ex to the Active Spot.')!;

    expect(lastMainFrame.board.stadium?.name).toBe("Team Rocket's Watchtower");
    expect(firstFrame.board.stadium).toBeNull();
    for (const player of Object.values(firstFrame.board.players)) {
      expect(player).toMatchObject({ active: null, bench: [], discard: [], prizesRemaining: 6 });
    }
    expect(activeSet.board.players.PlayerA.active?.name).toBe('Duskull');
    expect(activeSet.board.players.PlayerB.active?.name).toBe('Mega Kangaskhan ex');
    expect(activeSet.board.players.PlayerA.hand.knownCards).toHaveLength(6);
  });

  it('takes Sudden Death Prize cards from the Sudden Death game', () => {
    const legacy = parse(endSuddenDeathWithPrizes('PlayerA took a Prize card.', 'All Prize cards taken.'), LEGACY_PLAYED_ON);
    const legacyReplay = buildBattleLogReplay(legacy, 'PlayerA');
    const tiebreaker = parse(endSuddenDeathWithPrizes('PlayerA took 2 Prize cards.', 'Your opponent has fewer Prize cards.'), PLAYED_ON);
    const tiebreakerReplay = buildBattleLogReplay(tiebreaker, 'PlayerA');

    expect(legacyReplay.frames.at(-1)!.board.players.PlayerA.prizesRemaining).toBe(0);
    expect(tiebreakerReplay.frames.at(-1)!.board.players.PlayerA.prizesRemaining).toBe(4);
    for (const replay of [legacyReplay, tiebreakerReplay]) {
      expect(replay.diagnostics?.filter((diagnostic) => diagnostic.code === 'invalid-prize-count')).toEqual([]);
    }
  });
});
