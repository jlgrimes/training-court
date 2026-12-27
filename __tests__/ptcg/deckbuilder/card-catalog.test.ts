/** @jest-environment node */

import { getAllDeckbuilderCards } from '../../../lib/server/ptcg-card-catalog';

beforeEach(() => {
  globalThis.__ptcgDeckbuilderCatalogCache = undefined;
});

afterEach(() => {
  jest.restoreAllMocks();
  globalThis.__ptcgDeckbuilderCatalogCache = undefined;
});

it.each([
  ['METAL', 'Pokemon', [], undefined],
  ['Fighting,Metal', 'Pokemon', [], undefined],
  ['Pokémon', 'Pokemon', [], undefined],
  ['Trainer:ITEM', 'Trainer', ['Item'], undefined],
  ['Trainer:SUPPORTER', 'Trainer', ['Supporter'], undefined],
  ['Trainer:TOOL', 'Trainer', ['Pokemon Tool'], undefined],
  ['Trainer:Item:Pokémon Tool', 'Trainer', ['Item', 'Pokemon Tool'], undefined],
  ['Trainer:STADIUM', 'Trainer', ['Stadium'], undefined],
  ['Energy:Basic Energy', 'Energy', ['Basic'], 'Basic'],
  ['Energy:Special Energy', 'Energy', ['Special'], 'Special'],
  ['Energy', 'Energy', [], undefined],
])('classifies catalog type %s', async (type, category, subtypes, energyKind) => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => [{ id: 'test-1', name: 'Test card', type, number: '1' }],
  } as Response);

  const [card] = await getAllDeckbuilderCards();
  expect(card.category).toBe(category);
  expect(card.metadata).toMatchObject({ supertype: category, subtypes, energyKind });
});

it('preserves explicit categories and subtypes from other catalog formats', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => [
      { name: 'Beldum', supertype: 'Pokémon', subtypes: ['Basic'], type: 'METAL' },
      { name: 'Poffin', category: 'Trainer', subtypes: ['Item'] },
      { name: 'Energy', types: ['Energy'], subtypes: ['Special'] },
      { name: 'Unclassified' },
    ],
  } as Response);

  const cards = await getAllDeckbuilderCards();
  expect(cards.map((card) => card.category)).toEqual(['Pokémon', 'Trainer', 'Energy', 'Unknown']);
  expect(cards[0].metadata.subtypes).toEqual(['Basic']);
  expect(cards[0].metadata.energyKind).toBeUndefined();
  expect(cards[2].metadata.energyKind).toBe('Special');
});

it('parses moves and the regulation mark from the catalog card text', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => [
      { id: 'Mega Evolution-031', name: 'Chi-Yu', type: 'FIRE', hp: 110, number: '031', legalityIcon: 'I',
        cardText: '[ [R] Scorching Earth: 40 If your opponent has a Stadium in play, discard it. ]\n\n' },
      { id: 'Mega Evolution-104', name: 'Mega Kangaskhan ex', type: 'COLORLESS', hp: 300, number: '104', legalityIcon: 'I',
        cardText: '[ Ability: Run Errand - Once during your turn, you may draw 2 cards. ]\n\n[ [C][C][C] Rapid-Fire Combo: 200+ Flip a coin. ]' },
      { id: 'Ascended Heroes-198', name: 'Poke Pad', type: 'Trainer:ITEM', number: '198', legalityIcon: 'I', cardText: 'Search your deck.' },
    ],
  } as Response);

  const [chiYu, kangaskhan, pad] = await getAllDeckbuilderCards();
  expect(chiYu.metadata).toMatchObject({ regulationMark: 'I', moves: [{ name: 'Scorching Earth', damage: 40 }] });
  expect(kangaskhan.metadata.moves).toEqual([{ name: 'Run Errand' }, { name: 'Rapid-Fire Combo', damage: 200 }]);
  expect(pad.metadata.moves).toBeUndefined();
});

it.each([
  [{ name: 'Bubbly {W} Energy', type: null }, 'Energy', 'Special'],
  [{ name: 'Basic Psychic Energy', type: 'Energy' }, 'Energy', 'Basic'],
  [{ name: 'Double Colorless Energy', type: 'Energy' }, 'Energy', 'Special'],
  [{ name: 'Darkness Energy', type: 'Energy' }, 'Energy', undefined],
])('classifies energy that the catalog leaves untyped: %o', async (raw, category, energyKind) => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => [{ id: 'test-1', number: '1', ...raw }],
  } as Response);

  const [card] = await getAllDeckbuilderCards();
  expect(card.category).toBe(category);
  expect(card.metadata.energyKind).toBe(energyKind);
});
