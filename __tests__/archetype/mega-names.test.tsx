import { render } from "@testing-library/react";
import { Sprite } from "@/components/archetype/sprites/Sprite";
import { normalizeArchetype } from "@/components/archetype/utils/archetype.utils";
import { capitalizeName, uncapitalizeName } from "@/components/battle-logs/utils/battle-log.utils";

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

  it('still finds the sprite when given the display name', () => {
    const { container } = render(<Sprite name="Mega Rayquaza" />);
    expect(decodeURIComponent(container.innerHTML)).toContain('/rayquaza-mega.png');
  });
});
