/**
 * Sudden Death: Live appends the Sudden Death game to the same log after "Entering Sudden Death." and a second Setup.
 * The app shares the website's parser and replay (packages/core), so this pins the same behaviour on the website fixture.
 */
import { buildBattleLogReplay, getBattleLogMetadataFromLog, parseBattleLog } from '@training-court/core';
import fs from 'fs';
import path from 'path';

const LOG = fs.readFileSync(path.resolve(__dirname, '../../__tests__/battle-logs/fixtures/sudden-death.txt'), 'utf8');
const parse = (log: string, playedOn: string) => parseBattleLog(log, 'sd', playedOn, null, null, 'PlayerA');

test('the Sudden Death game gets its own Setup and Prize cards', () => {
  const log = parse(LOG, '2026-12-16T20:44:52Z');
  const start = log.sections.findIndex((section) => section.game === 1);

  expect(log.sections[start - 1].body).toMatch(/Entering Sudden Death\.$/);
  expect(log.sections[start]).toMatchObject({ turnTitle: 'Setup', prizesAfterTurn: { PlayerA: 6, PlayerB: 6 } });
  expect(log.sections.at(-1)!.prizesAfterTurn).toEqual({ PlayerA: 6, PlayerB: 6 });
  expect(getBattleLogMetadataFromLog(log, 'PlayerA')).toMatchObject({ result: 'W', turn_order: '1' });
});

test('one-Prize Sudden Death games from before Live switched to six-Prize tiebreakers', () => {
  const log = parse(LOG.replace('Opponent conceded. PlayerA wins.', "PlayerA took a Prize card.\nAll Prize cards taken. PlayerA wins."), '2026-11-20T18:00:00Z');

  expect(log.sections.find((section) => section.game === 1)!.prizesAfterTurn).toEqual({ PlayerA: 1, PlayerB: 1 });
  expect(log.sections.at(-1)!.prizesAfterTurn).toEqual({ PlayerA: 0, PlayerB: 1 });
});

test('the replay starts the Sudden Death game on an empty board', () => {
  const log = parse(LOG, '2026-12-16T20:44:52Z');
  const start = log.sections.findIndex((section) => section.game === 1);
  const first = buildBattleLogReplay(log, 'PlayerA').frames.find((frame) => frame.sectionIndex === start)!;

  expect(first.board.stadium).toBeNull();
  for (const player of Object.values(first.board.players)) {
    expect(player).toMatchObject({ active: null, bench: [], discard: [], prizesRemaining: 6 });
  }
});
