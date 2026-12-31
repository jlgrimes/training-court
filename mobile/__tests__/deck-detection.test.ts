/**
 * Battle log import and deck detection (import-detect feedback batch): Spain's Spanish logs import,
 * player names are not read as decks, Hydrapple is not Dipplin, Spanish/Italian deck lines are read,
 * and hand-typed deck names merge in Stats. Same parser as the website (packages/core).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  aggregatesToMatchups,
  determineArchetype,
  getBattleLogMetadataFromLog,
  normalizeArchetype,
  parseBattleLog,
  type MatchupAggregateRow,
} from '@training-court/core';

const parse = (log: string) => parseBattleLog(log, 'logId', '2026-12-17', null, null, null);
const finalPrizes = (log: string) => {
  const { sections } = parse(log);
  return sections[sections.length - 1].prizesAfterTurn;
};

describe('deck detection fixes (feedback 901, 1058, 1015)', () => {
  it("does not read the player's own name as their deck (feedback 901: 'Arceus90001')", () => {
    expect(determineArchetype(['Arceus90001 played Dwebble to the Bench.'], 'Arceus90001', 'en')).toBeUndefined();
    expect(determineArchetype(["Arceus90001's Dwebble was Knocked Out!"], 'Arceus90001', 'en')).toBeUndefined();
    expect(determineArchetype(['SlowkingFan played Dreepy to the Bench.'], 'SlowkingFan', 'en')).toEqual('dragapult');
  });

  it('still finds a Pokémon whose name contains the player name', () => {
    expect(determineArchetype(["Mew played Team Rocket's Mewtwo ex to the Bench."], 'Mew', 'en')).toEqual('mewtwo');
  });

  it('labels Hydrapple decks Hydrapple, not Dipplin or Meganium (feedback 1058)', () => {
    const hydrapple = [
      'opp played Applin to the Bench.',
      'opp evolved Applin to Dipplin on the Bench.',
      'opp evolved Dipplin to Hydrapple ex on the Bench.',
      'opp evolved Bayleef to Meganium on the Bench.',
    ];
    expect(determineArchetype(hydrapple, 'opp', 'en')).toEqual('hydrapple');
    expect(determineArchetype(hydrapple.slice(0, 2), 'opp', 'en')).toEqual('dipplin');
  });

  it('labels Mega Sharpedo decks that run Tatsugiri as Mega Sharpedo (feedback 1015)', () => {
    expect(determineArchetype([
      'me played Tatsugiri to the Bench.',
      'me evolved Carvanha to Mega Sharpedo ex on the Bench.',
    ], 'me', 'en')).toEqual('sharpedo-mega');
  });

  it.each([
    // Spanish: Latin America and Spain
    ['es', 'jugador hizo que el Dreepy en Banca evolucione a Drakloak.', 'dragapult'],
    ['es', 'El Mega-Kangaskhan ex de jugador usó Encargo Urgente.', 'kangaskhan-mega'],
    ['es', '¡El Slowking de jugador quedó Fuera de Combate!', 'slowking'],
    ['es', 'jugador ha hecho que el Tarountula del Team Rocket en Banca evolucione a Spidops del Team Rocket.', 'spidops,mewtwo'],
    ['es', 'jugador ha puesto en juego a Dhelmise en la Banca.', 'dhelmise'],
    // Italian
    ['it', 'giocatore ha fatto evolvere Slowpoke in panchina in Slowking.', 'slowking'],
    ['it', 'Mega Kangaskhan-ex di giocatore ha usato Sbrigare Commissioni.', 'kangaskhan-mega'],
    ['it', 'giocatore ha giocato Dhelmise in panchina.', 'dhelmise'],
  ] as const)('reads %s deck lines: %s', (language, line, expected) => {
    expect(determineArchetype([line], line.includes('giocatore') ? 'giocatore' : 'jugador', language)).toEqual(expected);
  });

  it("ignores the opponent's Pokémon named in an attack that deals damage", () => {
    const attack = 'Mega Rayquaza-ex di altro ha usato Tempesta di Smeraldo su Mega Kangaskhan-ex di giocatore, infliggendo 200 danni.';
    expect(determineArchetype([attack], 'giocatore', 'it')).toBeUndefined();
  });
});

describe('decks named by two Pokémon (feedback 1066)', () => {
  const lines = (...cards: string[]) => cards.map((card) => `me played ${card} to the Bench.`);

  it.each([
    ['dragapult,blaziken', ['Dreepy', 'Torchic']],
    ['dragapult,dusknoir', ['Dreepy', 'Duskull']],
    ['alakazam,dusknoir', ['Alakazam', 'Dusclops']],
    ['dipplin,thwackey', ['Applin', 'Grookey']],
    ['lopunny-mega,cacturne', ['Mega Lopunny ex', 'Cacnea']],
  ])('finds %s', (expected, cards) => {
    expect(determineArchetype(lines(...cards), 'me', 'en')).toEqual(expected);
    expect(determineArchetype(lines(cards[0]), 'me', 'en')).toEqual(expected.split(',')[0]);
  });

  it('leaves off a second card that many players do not name their deck after', () => {
    expect(determineArchetype([...lines('Dreepy'), 'me played Crushing Hammer.'], 'me', 'en')).toEqual('dragapult');
    expect(determineArchetype(lines('Mega Excadrill ex', 'Beldum'), 'me', 'en')).toEqual('excadrill-mega');
  });

  it("does not take the second Pokémon from the opponent's side", () => {
    expect(determineArchetype([...lines('Dreepy'), 'opp played Torchic to the Bench.'], 'me', 'en')).toEqual('dragapult');
  });

  it('names Dhelmise and Typhlosion decks after themselves, not after a helper Pokémon', () => {
    expect(determineArchetype(lines('Shuppet', 'Dhelmise'), 'me', 'en')).toEqual('dhelmise');
    expect(determineArchetype(lines('Shuppet'), 'me', 'en')).toEqual('banette');
    expect(determineArchetype(lines('Dreepy', "Ethan's Cyndaquil"), 'me', 'en')).toEqual('typhlosion');
  });
});

describe('decks named by the wrong card, or not at all (feedback 1099)', () => {
  const lines = (...cards: string[]) => cards.map((card) => `me played ${card} to the Bench.`);

  it.each([
    ['kangaskhan-mega,clefairy', ["Lillie's Clefairy ex", 'Mega Kangaskhan ex']],
    ['excadrill-mega', ['Metagross', 'Drilbur']],
    ['lucario-mega', ['Lunatone', 'Riolu']],
    ['venusaur-mega', ['Teal Mask Ogerpon ex', 'Bulbasaur']],
  ])('names %s after its attacker, not its helper', (expected, [helper, attacker]) => {
    expect(determineArchetype(lines(helper, attacker), 'me', 'en')).toEqual(expected);
    expect(determineArchetype(lines(helper), 'me', 'en')).not.toEqual(expected);
  });

  it.each([
    ['Drilbur', 'excadrill-mega'], ['Riolu', 'lucario-mega'], ['Bulbasaur', 'venusaur-mega'], ['Murkrow', 'honchkrow'],
    ["Cynthia's Gible", 'garchomp'], ['Abra', 'alakazam'], ['Staryu', 'starmie-mega'],
  ])('finds the deck when only %s came out', (card, expected) => {
    expect(determineArchetype(lines(card), 'me', 'en')).toEqual(expected);
  });

  it('leaves a deck alone when its real attacker is on the board', () => {
    expect(determineArchetype(lines('Slowking', 'Mega Kangaskhan ex', "Lillie's Clefairy ex"), 'me', 'en')).toEqual('slowking');
    expect(determineArchetype(lines('Ceruledge ex', 'Drilbur'), 'me', 'en')).toEqual('ceruledge');
  });

  it('matches whole card names only', () => {
    expect(determineArchetype(lines('Crabrawler'), 'me', 'en')).toBeUndefined();
  });
});

describe('normalizeArchetype', () => {
  it.each([
    ['greninja-mega,dudunsparce', 'greninja-mega,dudunsparce'],
    ['Greninja Mega,dudunsparce', 'greninja-mega,dudunsparce'],
    ['Greninja Mega / Dudunsparce', 'greninja-mega,dudunsparce'],
    ['alakazam, dunsparce', 'alakazam,dunsparce'],
    ['', ''],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeArchetype(input)).toEqual(expected);
  });
});

describe("Spain's Spanish log (feedback 915, 1063)", () => {
  // Real export from the report, players renamed. Spain's Spanish says "ha robado", "ha cogido" and
  // "ha ganado" where Latin American Spanish says "robó", "tomó" and "ganó".
  const log = readFileSync(join(__dirname, '../../__tests__/battle-logs/fixtures/spain-spanish.txt'), 'utf8');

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

describe('Stats merges hand-typed deck names (feedback 898)', () => {
  const row = (deck: string, result: 'W' | 'L'): MatchupAggregateRow => ({
    source: 'Battle Logs', deck, decklist_id: null, opp_deck: 'dragapult', format: 'Standard',
    wins: result === 'W' ? 1 : 0, losses: result === 'L' ? 1 : 0, ties: 0,
    going_first_wins: 0, going_first_losses: 0, going_first_ties: 0,
    going_second_wins: 0, going_second_losses: 0, going_second_ties: 0,
    last_played: '2026-06-01T00:00:00.000Z',
  });

  test('"Greninja Mega,dudunsparce" and "greninja-mega,dudunsparce" are one deck', () => {
    const matchups = aggregatesToMatchups([row('greninja-mega,dudunsparce', 'W'), row('Greninja Mega,dudunsparce', 'L')]);
    expect(Object.keys(matchups)).toEqual(['greninja-mega,dudunsparce']);
    expect(matchups['greninja-mega,dudunsparce'].dragapult.total).toEqual([1, 1, 0]);
  });
});
