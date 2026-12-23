/**
 * Replay attack damage: the headline "for N damage" already includes Weakness/Resistance (shared engine in packages/core).
 */
import { buildBattleLogReplay, parseBattleLog } from '@training-court/core';

// Trimmed and anonymized from feedback #1085 (log 586c8f1a): Live prints the applied
// total in "for N damage" and then explains Weakness/Resistance in a second sentence.
const LOG = `Setup
Hero chose heads for the opening coin flip.
Hero won the coin toss.
Hero decided to go first.
Hero drew 7 cards for the opening hand.
- 7 drawn cards.
   • Applin, Dipplin, Hydrapple ex, Basic Grass Energy, Basic Grass Energy, Night Stretcher, Briar
Rival drew 7 cards for the opening hand.
- 7 drawn cards.
Hero played Applin to the Active Spot.
Rival played Moltres to the Active Spot.

Hero's Turn
Hero drew Judge.
Hero ended their turn.

Rival's Turn
Rival drew a card.
Rival attached Basic Fire Energy to Moltres in the Active Spot.
Rival ended their turn.

Hero's Turn
Hero drew Ultra Ball.
Hero evolved Applin to Dipplin in the Active Spot.
Hero evolved Dipplin to Hydrapple ex in the Active Spot.
Hero ended their turn.

Rival's Turn
Rival drew a card.
Rival's Moltres used Fighting Wings on Hero’s Hydrapple ex for 220 damage. Hero's Hydrapple ex took 110 more damage because of Fire Weakness.
- Damage breakdown:
   • Base damage: 20 damage
   • Pokémon ex: 90 damage
   • Weakness to Fire: 110 damage
   • Total damage: 220 damage

Rival ended their turn.

Hero's Turn
Hero drew Tapu Bulu.
Hero's Hydrapple ex used Ripening Charge.
- Hero attached Basic Grass Energy to Hydrapple ex in the Active Spot.
- Hero's Hydrapple ex healed 30 damage.
Hero's Hydrapple ex used Syrup Storm on Rival’s Moltres for 30 damage. Rival's Moltres took -30 less damage because of Grass Resistance.
- Damage breakdown:
   • Base damage: 60 damage
   • Resistance to Grass: -30 damage
   • Total damage: 30 damage
Opponent conceded. Hero wins.
`;

const replay = () => buildBattleLogReplay(parseBattleLog(LOG, 'id', '2026-12-15', null, null, 'Hero'), 'Hero');
const frameOf = (frames: ReturnType<typeof replay>['frames'], text: string) => frames.find((frame) => frame.event.title.includes(text))!;

it('does not add the Weakness explanation on top of the attack total', () => {
  const { frames } = replay();
  const hit = frameOf(frames, 'Fighting Wings on Hero');
  expect(hit.board.players.Hero.active?.name).toBe('Hydrapple ex');
  // 220 is below Hydrapple ex's 330 HP; adding the 110 again showed a surviving Pokémon at 330.
  expect(hit.board.players.Hero.active?.damage).toBe(220);
  expect(frameOf(frames, 'Ripening Charge').board.players.Hero.active?.damage).toBe(190);
  expect(hit.operations?.[0].kind).toBe('attackMatch');
  expect(hit.operations?.[0].parameters?.modifier).toBe('110');
});

it('applies the attack total when Live explains a Resistance reduction', () => {
  const hit = frameOf(replay().frames, 'Syrup Storm on Rival');
  expect(hit.board.players.Rival.active?.damage).toBe(30);
  expect(hit.operations?.[0].kind).toBe('attackMatch');
  expect(hit.operations?.[0].parameters?.modifier).toBe('-30');
});
