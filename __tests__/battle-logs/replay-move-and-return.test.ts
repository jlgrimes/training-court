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
