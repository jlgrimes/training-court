/** @jest-environment node */
import { buildBattleLogReplay } from '@/components/battle-logs/Replay/battle-log-replay.utils';
import { collectReplayCardEvidence } from '@/components/battle-logs/Replay/card-evidence';
import { replayCardKey } from '@/components/battle-logs/Replay/card-identity';
import { parseBattleLog } from '@/components/battle-logs/utils/battle-log.utils';

// Trimmed from feedback #1085 (log febacfe9); player names anonymized.
const chiYuLog = `Setup
PlayerA chose heads for the opening coin flip.
PlayerA won the coin toss.
PlayerA decided to go first.
PlayerA drew 7 cards for the opening hand.
- 7 drawn cards.
PlayerB drew 7 cards for the opening hand.
- 7 drawn cards.
   • Basic Grass Energy, Night Stretcher, Basic Grass Energy, Meganium, Dipplin, Ultra Ball, Meganium
PlayerA played Charmander to the Active Spot.
PlayerB played Celebi to the Active Spot.

PlayerA's Turn
PlayerA drew a card.
PlayerA ended their turn.

PlayerB's Turn
PlayerB drew a card.
PlayerB played Teal Mask Ogerpon ex to the Bench.
PlayerB ended their turn.

PlayerA's Turn
PlayerA drew a card.
PlayerA played Chi-Yu to the Bench.
PlayerA attached Basic Fire Energy to Chi-Yu on the Bench.
PlayerA retreated Charmander to the Bench.
PlayerA's Chi-Yu is now in the Active Spot.
PlayerA's Chi-Yu used Scorching Earth on PlayerB’s Celebi for 80 damage. PlayerB's Celebi took 40 more damage because of Fire Weakness.
- Damage breakdown:
   • Base damage: 40 damage
   • Weakness to Fire: 40 damage
   • Total damage: 80 damage

PlayerB's Celebi was Knocked Out!
PlayerA took a Prize card.
A card was added to PlayerA's hand.
PlayerB's Teal Mask Ogerpon ex is now in the Active Spot.

PlayerB's Turn
PlayerB drew a card.
PlayerB's Teal Mask Ogerpon ex used Teal Dance.
- PlayerB attached Basic Grass Energy to Teal Mask Ogerpon ex in the Active Spot.
- PlayerB drew a card.
PlayerB ended their turn.
PlayerB conceded the game. PlayerA wins.
`;

const parse = (text: string) => parseBattleLog(text, 'evidence-log', '2026-12-15T06:24:23Z', null, null, 'PlayerA', 'Standard');

it('records the attack each name-only Pokemon used, with the logged base damage', () => {
  const evidence = collectReplayCardEvidence(buildBattleLogReplay(parse(chiYuLog)));
  expect(evidence[replayCardKey({ name: 'Chi-Yu' })]).toEqual({ moves: [{ name: 'Scorching Earth', baseDamage: 40 }] });
  expect(evidence[replayCardKey({ name: 'Teal Mask Ogerpon ex' })]).toEqual({ moves: [{ name: 'Teal Dance' }] });
  // Celebi was Knocked Out in the same turn, so its damage proves nothing about its HP.
  expect(evidence[replayCardKey({ name: 'Celebi' })]).toBeUndefined();
});

it('treats damage a Pokemon survived into a later turn as a lower bound on its HP', () => {
  const log = parse(`Setup
PlayerA chose heads for the opening coin flip.
PlayerA won the coin toss.
PlayerA decided to go first.
PlayerA drew 7 cards for the opening hand.
- 7 drawn cards.
PlayerB drew 7 cards for the opening hand.
- 7 drawn cards.
PlayerA played Riolu to the Active Spot.
PlayerB played Dunsparce to the Active Spot.

PlayerA's Turn
PlayerA drew a card.
PlayerA ended their turn.

PlayerB's Turn
PlayerB drew a card.
PlayerB's Dunsparce used Gnaw on PlayerA’s Riolu for 70 damage.

PlayerA's Turn
PlayerA drew a card.
PlayerA ended their turn.
PlayerB conceded the game. PlayerA wins.
`);
  const evidence = collectReplayCardEvidence(buildBattleLogReplay(log));
  expect(evidence[replayCardKey({ name: 'Riolu' })]).toEqual({ minHp: 80 });
  expect(evidence[replayCardKey({ name: 'Dunsparce' })]).toEqual({ moves: [{ name: 'Gnaw' }] });
});
