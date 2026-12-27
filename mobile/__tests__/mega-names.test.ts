import { capitalizeName, normalizeArchetype, uncapitalizeName } from '@training-court/core';

import { searchPokedex } from '@/features/deck-picker/pokedex';

describe('Mega names', () => {
  it.each([
    ['rayquaza-mega', 'Mega Rayquaza'],
    ['charizard-mega-x', 'Mega Charizard X'],
    ['absol-mega-z', 'Mega Absol Z'],
    ['lopunny-mega,dudunsparce', 'Mega Lopunny / Dudunsparce'],
    ['slowbro,kangaskhan-mega', 'Slowbro / Mega Kangaskhan'],
    ['meganium', 'Meganium'],
    ['yanmega', 'Yanmega'],
    ['porygon-z', 'Porygon Z'],
    ['raging-bolt,ogerpon', 'Raging Bolt / Ogerpon'],
  ])('%s reads "%s", and back', (slug, label) => {
    expect(capitalizeName(slug)).toBe(label);
    expect(uncapitalizeName(label)).toBe(slug);
    expect(uncapitalizeName(slug)).toBe(slug);
    expect(normalizeArchetype(label)).toBe(slug);
  });

  it('folds both word orders into one deck', () => {
    expect(normalizeArchetype('Greninja Mega / Dudunsparce')).toBe('greninja-mega,dudunsparce');
    expect(normalizeArchetype('Mega Greninja / Dudunsparce')).toBe('greninja-mega,dudunsparce');
  });

  it('finds a Mega in either order', () => {
    const names = ['rayquaza', 'rayquaza-mega', 'meganium', 'charizard-mega-x', 'raging-bolt'];
    expect(searchPokedex(names, 'mega ray')).toEqual(['rayquaza-mega']);
    expect(searchPokedex(names, 'rayquaza mega')).toEqual(['rayquaza-mega']);
    expect(searchPokedex(names, 'Rayquaza')).toEqual(['rayquaza', 'rayquaza-mega']);
    expect(searchPokedex(names, 'mega charizard x')).toEqual(['charizard-mega-x']);
    expect(searchPokedex(names, 'bolt')).toEqual(['raging-bolt']);
    expect(searchPokedex(names, ' ')).toEqual([]);
  });
});
