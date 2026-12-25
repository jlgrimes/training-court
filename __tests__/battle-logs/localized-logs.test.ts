import { readFileSync } from 'fs';
import { join } from 'path';
import { parseBattleLog } from '@/components/battle-logs/utils/battle-log.utils';
import { getBattleLogMetadataFromLog } from '@/components/battle-logs/BattleLogInput/BattleLogInput.utils';
import { buildBattleLogReplay } from '@/components/battle-logs/Replay/battle-log-replay.utils';
import { isReplaySupported } from '@/lib/i18n/battle-log';
import { battleLogBrazilianPortugueseConcession } from '@/components/battle-logs/utils/testing-files/battleLogBrazilianPortugueseConcession';
import { battleLogGerman } from '@/components/battle-logs/utils/testing-files/battleLogGerman';
import { battleLogItalian } from '@/components/battle-logs/utils/testing-files/battleLogItalian';
import { battleLogSpanish } from '@/components/battle-logs/utils/testing-files/battleLogSpanish';

const parse = (log: string) => parseBattleLog(log, 'logId', '2026-12-17', null, null, null);
const finalPrizes = (log: string) => {
  const { sections } = parse(log);
  return sections[sections.length - 1].prizesAfterTurn;
};

describe('Brazilian Portuguese log (feedback #1089)', () => {
  it('identifies the players, winner and turn order', () => {
    const parsed = parse(battleLogBrazilianPortugueseConcession);

    expect(parsed.language).toBe('pt-br');
    expect(parsed.winner).toBe('BrPtPlayer');
    expect(getBattleLogMetadataFromLog(parsed, 'BrPtPlayer')).toMatchObject({ result: 'W', turn_order: '1', opp_archetype: 'dragapult,blaziken' });
  });

  it('counts multi-prize knockouts ("pegou 2 cartas de Prêmio")', () => {
    // BrPtPlayer took 2 + 2 + 1, BrPtOpponent took 2 + 2.
    expect(finalPrizes(battleLogBrazilianPortugueseConcession)).toEqual({ BrPtOpponent: 2, BrPtPlayer: 1 });
  });

  it('is not sent to the English-only replay board', () => {
    const parsed = parse(battleLogBrazilianPortugueseConcession);

    expect(isReplaySupported(parsed.language)).toBe(false);
    expect(isReplaySupported('en')).toBe(true);
    const replay = buildBattleLogReplay(parsed, 'BrPtPlayer');
    expect(replay.frames[0].assessment?.diagnostics.map((d) => d.code)).toContain('unsupported-language');
  });
});

describe('prize counting matches both "a Prize card" and "N Prize cards" in localized logs', () => {
  it.each([
    // tomó 2 cartas de Premio x3 / tomó 2 + tomó una carta de Premio
    ['Spanish', battleLogSpanish, { jugador1: 0, jugador2: 3 }],
    // ha preso 2 carte Premio + 3x una carta Premio / 2x 2 carte + una carta
    ['Italian', battleLogItalian, { italianPlayer1: 1, italianPlayer2: 1 }],
    // hat 2 Preiskarten x2 + hat eine Preiskarte x2
    ['German', battleLogGerman, { player1: 6, player2: 0 }],
  ])('%s', (_language, log, expected) => {
    expect(finalPrizes(log)).toEqual(expected);
  });
});

describe("Spain's Spanish log (feedback 915, 1063)", () => {
  // Real export from the report, players renamed. Spain's Spanish says "ha robado", "ha cogido" and
  // "ha ganado" where Latin American Spanish says "robó", "tomó" and "ganó".
  const log = readFileSync(join(__dirname, 'fixtures/spain-spanish.txt'), 'utf8');

  it('finds both players, the winner and turn order', () => {
    const parsed = parse(log);

    expect(parsed.language).toBe('es');
    expect(parsed.players.map((player) => player.name)).toEqual(['JugadorEspana', 'RivalEspana']);
    expect(parsed.winner).toBe('RivalEspana');
    expect(getBattleLogMetadataFromLog(parsed, 'RivalEspana')).toMatchObject({ result: 'W', turn_order: '1', archetype: 'spidops,mewtwo' });
    expect(getBattleLogMetadataFromLog(parsed, 'JugadorEspana')).toMatchObject({ result: 'L', turn_order: '2' });
  });

  it('counts "ha cogido una carta de Premio"', () => {
    expect(finalPrizes(log)).toEqual({ JugadorEspana: 4, RivalEspana: 4 });
  });
});
