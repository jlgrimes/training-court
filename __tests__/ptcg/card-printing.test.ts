import { indexPrintingSets, parseCardMoves, printingLegality, rankPrintings } from '@/lib/ptcg/card-printing';

const printing = (id: string, setCode: string, setReleaseDate: string, regulationMark: string, hp: string, moves: Array<{ name: string; damage?: number }>) =>
  ({ id, localId: id.split('-')[1], metadata: { setCode, setReleaseDate, regulationMark, hp, moves } });

// Same-name printings as they appear in the card catalog.
const chiYu = [
  printing('PBL-059', 'PBL', '2026-05-22', 'J', '90', [{ name: 'Whirling Envy', damage: 20 }]),
  printing('MEG-031', 'MEG', '2025-09-26', 'I', '110', [{ name: 'Scorching Earth', damage: 40 }]),
  printing('TWM-039', 'TWM', '2024-05-24', 'H', '110', [{ name: 'Allure' }, { name: 'Ground Melter', damage: 60 }]),
  printing('PAR-029', 'PAR', '2023-11-03', 'G', '110', [{ name: 'Flare Bringer' }, { name: 'Megafire of Envy', damage: 50 }]),
];
const riolu = [
  printing('ASC-112', 'ASC', '2026-01-30', 'I', '80', [{ name: 'Accelerating Stab', damage: 30 }]),
  printing('MEG-076', 'MEG', '2025-09-26', 'I', '80', [{ name: 'Accelerating Stab', damage: 30 }]),
  printing('PRE-050', 'PRE', '2025-01-17', 'H', '70', [{ name: 'Quick Attack', damage: 10 }]),
  printing('SCR-081', 'SCR', '2024-09-13', 'H', '70', [{ name: 'Punch', damage: 30 }]),
  printing('SVI-113', 'SVI', '2023-03-30', 'G', '70', [{ name: 'Punch', damage: 10 }, { name: 'Reckless Charge', damage: 50 }]),
];
const sets = indexPrintingSets([
  ...chiYu, ...riolu,
  printing('TEF-001', 'TEF', '2024-03-22', 'H', '60', []),
  printing('DLR-001', 'DLR', '2026-11-04', 'J', '60', []),
  printing('WHT-001', 'WHT', '2025-07-18', 'I', '60', []),
  printing('BLK-001', 'BLK', '2025-07-18', 'I', '60', []),
]);
const ids = (cards: Array<{ id: string }>) => cards.map((card) => card.id);
const december = printingLegality({ format: 'Standard', playedAt: '2026-12-15T06:24:23Z' }, sets);

describe('parseCardMoves', () => {
  it.each([
    ['[ [R] Scorching Earth: 40 If your opponent has a Stadium in play, discard it. ]\n\n', [{ name: 'Scorching Earth', damage: 40 }]],
    ['[ Ability: Run Errand - Once during your turn, draw 2 cards. ]\n\n[ [C][C][C] Rapid-Fire Combo: 200+ Flip a coin. ]', [{ name: 'Run Errand' }, { name: 'Rapid-Fire Combo', damage: 200 }]],
    ['[F] Punch: 10 damage.\n\n[F][C] Reckless Charge: 50 damage. This Pokémon also does 20 damage to itself.', [{ name: 'Punch', damage: 10 }, { name: 'Reckless Charge', damage: 50 }]],
    ['Ability: Scorching Armor\nIf this Pokémon is damaged, the Attacking Pokémon is now Burned.\n\n[R][C] Steam Artillery: 70 damage.', [{ name: 'Scorching Armor' }, { name: 'Steam Artillery', damage: 70 }]],
    ['[F][F][C] Sun-Drenched Tackle 160 During your next turn, this Pokemon can\'t attack.', [{ name: 'Sun-Drenched Tackle', damage: 160 }]],
    ['[-] Singe: Your opponent\'s Active Pokémon is now Burned.\n\nBlubbering: 10 damage.', [{ name: 'Singe' }, { name: 'Blubbering', damage: 10 }]],
    ['[C][C][C] Cruel Arrow: This attack does 100 damage to 1 of your opponent\'s Pokémon.', [{ name: 'Cruel Arrow' }]],
  ])('reads %j', (text, moves) => expect(parseCardMoves(text)).toEqual(moves));

  it('ignores rule text', () => {
    expect(parseCardMoves('Play this card as if it were a 60-HP Basic [C] Pokémon. At any time during your turn, you may discard this card from play.')).toEqual([]);
  });
});

describe('printingLegality', () => {
  it('uses the regulation marks legal in Standard on the day the game was played', () => {
    expect(chiYu.map(december)).toEqual([true, true, true, false]);
    const beforeRotation = printingLegality({ format: 'Standard', playedAt: '2026-03-01' }, sets);
    expect(chiYu.map(beforeRotation)).toEqual([false, true, true, true]);
  });

  it('reads set-range formats from the catalog, including paired end sets', () => {
    expect(chiYu.map(printingLegality({ format: 'TEF-DLR', playedAt: '2026-12-15' }, sets))).toEqual([true, true, true, false]);
    expect(chiYu.map(printingLegality({ format: 'SVI-WHT/BLK', playedAt: '2026-12-15' }, sets))).toEqual([false, false, true, true]);
  });

  it('never treats a printing released after the game as legal', () => {
    expect(chiYu.map(printingLegality({ format: 'Expanded', playedAt: '2025-01-01' }, sets))).toEqual([false, false, true, true]);
  });
});

describe('rankPrintings', () => {
  it('picks the printing whose attack the log shows (feedback #1085)', () => {
    expect(rankPrintings(chiYu, { moves: [{ name: 'Scorching Earth', baseDamage: 40 }] }, december)[0].id).toBe('MEG-031');
    expect(rankPrintings(chiYu, { moves: [{ name: 'Flare Bringer' }] }, december)[0].id).toBe('PAR-029');
  });

  it('uses printed base damage to separate printings that share an attack name', () => {
    expect(rankPrintings(riolu, { moves: [{ name: 'Punch', baseDamage: 10 }] }, december)[0].id).toBe('SVI-113');
    expect(rankPrintings(riolu, { moves: [{ name: 'Punch', baseDamage: 30 }] }, december)[0].id).toBe('SCR-081');
  });

  it('uses HP the Pokemon must have had', () => {
    expect(rankPrintings(riolu, { minHp: 80 }, december)[0].id).toBe('ASC-112');
  });

  it('falls back to the newest legal printing without evidence', () => {
    expect(ids(rankPrintings(chiYu, undefined, december))).toEqual(['PBL-059', 'MEG-031', 'TWM-039', 'PAR-029']);
    const november2025 = printingLegality({ format: 'Standard', playedAt: '2025-11-01' }, sets);
    expect(rankPrintings(chiYu, undefined, november2025)[0].id).toBe('MEG-031');
  });

  it('prefers known text over unknown text, and unknown text over a printing without the move', () => {
    const unknown = { ...chiYu[0], id: 'UNKNOWN', metadata: { ...chiYu[0].metadata, moves: undefined } };
    expect(ids(rankPrintings([unknown, chiYu[1], chiYu[2]], { moves: [{ name: 'Scorching Earth' }] }, december))).toEqual(['MEG-031', 'UNKNOWN', 'TWM-039']);
  });
});
