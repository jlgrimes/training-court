import { buildBattleLogReplay } from '@/components/battle-logs/Replay/battle-log-replay.utils';
import type { BattleLog, BattleLogAction } from '@/components/battle-logs/utils/battle-log.types';
import type { ReplayPlayerState, ReplayPokemon } from '@/components/battle-logs/Replay/battle-log-replay.types';

// Feedback 1093: Elgyem's Slight Shift copied an Energy instead of moving it, and Meowth ex's
// Tuck Tail left Meowth ex and its Energy in play. Lines are from the reporter's log, names replaced.
const log = (actions: BattleLogAction[]): BattleLog => ({
  id: 'test', language: 'en', date: '2026-12-21', winner: 'You',
  players: ['You', 'Opponent'].map((name) => ({ name, deck: undefined, oppDeck: undefined, result: name === 'You' ? 'W' : 'L' })),
  sections: [{ turnTitle: "You's Turn", player: 'You', body: '', prizesAfterTurn: {}, actions }],
});
const action = (title: string, ...details: string[]): BattleLogAction => ({ title, details });
const inPlay = (player: ReplayPlayerState) => [...(player.active ? [player.active] : []), ...player.bench];
const describe_ = (pokemon: ReplayPokemon) => `${pokemon.name}: ${pokemon.attachments.map((card) => card.name).join(', ')}`;
const last = (actions: BattleLogAction[]) => buildBattleLogReplay(log(actions)).frames.at(-1)!.board;

it("moves an Energy between the opponent's Pokémon for Slight Shift instead of copying it", () => {
  const board = last([
    action('You played Dunsparce to the Active Spot.'), action('You played Drakloak to the Bench.'), action('You played Meowth ex to the Bench.'),
    action('You attached Basic Fire Energy to Drakloak on the Bench.'),
    action('Opponent played Elgyem to the Active Spot.'),
    action("Opponent's Elgyem used Slight Shift.", '- You attached Basic Fire Energy to Meowth ex on the Bench.'),
  ]);

  expect(inPlay(board.players.You).map(describe_)).toEqual(['Dunsparce: ', 'Drakloak: ', 'Meowth ex: Basic Fire Energy']);
  expect(board.players.You.hand.knownCards).toEqual([]);
});

it("puts Meowth ex and every attached card into its owner's hand for Tuck Tail", () => {
  const board = last([
    action('You played Meowth ex to the Active Spot.'), action('You played Dudunsparce to the Bench.'),
    action('You attached Basic Fire Energy to Meowth ex in the Active Spot.'),
    action('You attached Basic Psychic Energy to Meowth ex in the Active Spot.'),
    action('Opponent played Elgyem to the Active Spot.'),
    action("You's Meowth ex used Tuck Tail on Opponent's Elgyem for 60 damage.",
      "- You moved You's 3 cards to their hand.", '   • Meowth ex, Basic Fire Energy, Basic Psychic Energy'),
    action("You's Dudunsparce is now in the Active Spot."),
  ]);

  expect(inPlay(board.players.You).map(describe_)).toEqual(['Dudunsparce: ']);
  expect(board.players.You.hand.knownCards.map((card) => card.name)).toEqual(['Meowth ex', 'Basic Fire Energy', 'Basic Psychic Energy']);
  expect(board.players.Opponent.active?.damage).toBe(60);
});

it('takes the listed cards from the discard pile, not a card called "3 cards"', () => {
  const board = last([
    action('You played Dreepy to the Active Spot.'),
    action('You discarded Drakloak.'), action('You discarded Basic Fire Energy.'), action('You discarded Basic Fire Energy.'),
    action("You played Lana's Aid.", "- You moved You's 3 cards to their hand.", '   • Drakloak, Basic Fire Energy, Basic Fire Energy'),
  ]);

  expect(board.players.You.hand.knownCards.map((card) => card.name)).toEqual(['Drakloak', 'Basic Fire Energy', 'Basic Fire Energy']);
  expect(board.players.You.discard.map((card) => card.name)).toEqual(["Lana's Aid"]);
});

it('returns the copy whose cards match the list for Scoop Up Cyclone', () => {
  const board = last([
    action('You played Teal Mask Ogerpon ex to the Active Spot.'), action('You played Teal Mask Ogerpon ex to the Bench.'),
    action('You attached Basic Grass Energy to Teal Mask Ogerpon ex in the Active Spot.'),
    action('You attached Basic Grass Energy to Teal Mask Ogerpon ex in the Active Spot.'),
    action('You attached Air Balloon to Teal Mask Ogerpon ex on the Bench.'),
    action("You played Scoop Up Cyclone.", "- You moved You's 3 cards to their hand.", '   • Teal Mask Ogerpon ex, Basic Grass Energy, Basic Grass Energy'),
  ]);

  expect(board.players.You.active).toBeNull();
  expect(inPlay(board.players.You).map(describe_)).toEqual(['Teal Mask Ogerpon ex: Air Balloon']);
  expect(board.players.You.hand.knownCards.map((card) => card.name)).toEqual(['Teal Mask Ogerpon ex', 'Basic Grass Energy', 'Basic Grass Energy']);
});

it('returns a Pokémon with no attachments named on the line for Scoop Up Cyclone', () => {
  const board = last([
    action('You played Dunsparce to the Active Spot.'), action('You played Meowth ex to the Bench.'),
    action("You played Scoop Up Cyclone.", "- You moved You's Meowth ex to their hand."),
  ]);

  expect(inPlay(board.players.You).map((pokemon) => pokemon.name)).toEqual(['Dunsparce']);
  expect(board.players.You.hand.knownCards.map((card) => card.name)).toEqual(['Meowth ex']);
});

// Feedback 1095: Mega Venusaur ex's Solar Transfer attached new Energy instead of moving it.
// Lines are from the reporter's log, names replaced.
it('moves Energy between your own Pokémon for Solar Transfer instead of adding it', () => {
  const setup = [
    action('You played Mega Venusaur ex to the Active Spot.'), action('You played Teal Mask Ogerpon ex to the Bench.'), action('You played Regigigas to the Bench.'),
    action('You attached Basic Grass Energy to Teal Mask Ogerpon ex on the Bench.'), action('You attached Basic Grass Energy to Teal Mask Ogerpon ex on the Bench.'),
  ];
  const toActive = action("You's Mega Venusaur ex used Solar Transfer.",
    '- You attached Basic Grass Energy to Mega Venusaur ex in the Active Spot.', '- You attached Basic Grass Energy to Mega Venusaur ex in the Active Spot.');
  const back = action("You's Mega Venusaur ex used Solar Transfer.", '- You attached Basic Grass Energy to Regigigas on the Bench.');

  expect(inPlay(last([...setup, toActive]).players.You).map(describe_))
    .toEqual(['Mega Venusaur ex: Basic Grass Energy, Basic Grass Energy', 'Teal Mask Ogerpon ex: ', 'Regigigas: ']);
  const board = last([...setup, toActive, back]);
  expect(inPlay(board.players.You).map(describe_)).toEqual(['Mega Venusaur ex: Basic Grass Energy', 'Teal Mask Ogerpon ex: ', 'Regigigas: Basic Grass Energy']);
  expect(board.players.You.hand.knownCards).toEqual([]);
});

it("moves Energy for Energy Switch, keeping the Active Pokémon's own when a Benched one could be the source", () => {
  const board = last([
    action('You played Mega Rayquaza ex to the Active Spot.'), action('You played Dunsparce to the Bench.'), action('You played Regigigas to the Bench.'),
    action('You attached Basic Fire Energy to Mega Rayquaza ex in the Active Spot.'), action('You attached Basic Fire Energy to Dunsparce on the Bench.'),
    action('You played Energy Switch.', '- You attached Basic Fire Energy to Regigigas on the Bench.'),
  ]);

  expect(inPlay(board.players.You).map(describe_)).toEqual(['Mega Rayquaza ex: Basic Fire Energy', 'Dunsparce: ', 'Regigigas: Basic Fire Energy']);
});

it('takes the Energy from the attacker itself for Volt Cyclone', () => {
  const board = last([
    action('You played Iron Thorns ex to the Active Spot.'), action('You played Dunsparce to the Bench.'), action('You played Regigigas to the Bench.'),
    action('Opponent played Elgyem to the Active Spot.'),
    action('You attached Basic Lightning Energy to Iron Thorns ex in the Active Spot.'), action('You attached Basic Lightning Energy to Dunsparce on the Bench.'),
    action("You's Iron Thorns ex used Volt Cyclone on Opponent's Elgyem for 140 damage.", '- You attached Basic Lightning Energy to Regigigas on the Bench.'),
  ]);

  expect(inPlay(board.players.You).map(describe_)).toEqual(['Iron Thorns ex: ', 'Dunsparce: Basic Lightning Energy', 'Regigigas: Basic Lightning Energy']);
});

it('attaches from the discard pile or the deck without using up a copy in hand', () => {
  const start = [
    action('You played Regigigas to the Active Spot.'), action('You played Metang to the Bench.'),
    action('You drew Basic Psychic Energy.'), action('You drew Basic Metal Energy.'),
  ];
  const patch = last([...start, action('You discarded Basic Psychic Energy.'), action('You drew Basic Psychic Energy.'),
    action('You played Wondrous Patch.', '- You attached Basic Psychic Energy to Metang on the Bench.')]).players.You;
  expect(patch.discard.map((card) => card.name)).toEqual(['Wondrous Patch']);
  expect(patch.hand.knownCards.map((card) => card.name)).toEqual(['Basic Metal Energy', 'Basic Psychic Energy']);

  const maker = last([...start, action("You's Metang used Metal Maker.", '- You attached Basic Metal Energy to Metang on the Bench.')]).players.You;
  expect(maker.hand.knownCards.map((card) => card.name)).toEqual(['Basic Psychic Energy', 'Basic Metal Energy']);
});
