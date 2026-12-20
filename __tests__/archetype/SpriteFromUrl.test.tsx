import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { Sprite } from '@/components/archetype/sprites/Sprite';
import { SpriteFromUrl } from '@/components/archetype/sprites/SpriteFromUrl';
import { pkmnToImgSrc, spriteFallbackUrl } from '@/components/archetype/sprites/sprites.utils';

const R2 = 'https://r2.limitlesstcg.net/pokemon/gen9/';

describe('sprite fallback', () => {
  // Every Mega form the Limitless Pokédex lists (so the deck picker offers it) whose sprite 404'd on
  // r2.limitlesstcg.net when checked on Dec 19 2026. Their base forms all load.
  it.each([
    ['zeraora-mega', 'zeraora'],
    ['golurk-mega', 'golurk'],
    ['absol-mega-z', 'absol'],
    ['garchomp-mega-z', 'garchomp'],
    ['raichu-mega-x', 'raichu'],
    ['raichu-mega-y', 'raichu'],
    ['heatran-mega', 'heatran'],
    ['staraptor-mega', 'staraptor'],
    ['glimmora-mega', 'glimmora'],
    ['crabominable-mega', 'crabominable'],
    ['chimecho-mega', 'chimecho'],
    ['meowstic-mega', 'meowstic'],
    ['magearna-mega', 'magearna'],
    ['scovillain-mega', 'scovillain'],
    ['tatsugiri-mega', 'tatsugiri'],
    ['baxcalibur-mega', 'baxcalibur'],
  ])('falls back from %s to the %s sprite', (mega, base) => {
    expect(spriteFallbackUrl(pkmnToImgSrc(mega)!)).toBe(`${R2}${base}.png`);
  });

  it.each(['dragapult', 'water-pride', 'meganium', 'yanmega'])('has nothing to fall back to for %s', (name) => {
    expect(spriteFallbackUrl(pkmnToImgSrc(name)!)).toBeUndefined();
  });

  it('has nothing to fall back to for our own sprites', () => {
    expect(spriteFallbackUrl(pkmnToImgSrc('crushing-hammer')!)).toBeUndefined();
  });
});

describe('SpriteFromUrl', () => {
  it('labels the sprite with the Pokémon name, not its URL', () => {
    render(<SpriteFromUrl url={`${R2}dragapult.png`} />);
    const img = screen.getByRole('img', { name: 'dragapult' });
    expect(img).toHaveAttribute('src', `${R2}dragapult.png`);
  });

  it('shows the base form when a Mega sprite is missing, then a placeholder, never a broken image', () => {
    render(<Sprite name="zeraora-mega" />);
    fireEvent.error(screen.getByRole('img', { name: 'zeraora-mega' }));

    const base = screen.getByRole('img', { name: 'zeraora-mega' });
    expect(base.tagName).toBe('IMG');
    expect(base).toHaveAttribute('src', `${R2}zeraora.png`);

    fireEvent.error(base);
    const placeholder = screen.getByRole('img', { name: 'zeraora-mega' });
    expect(placeholder.tagName).toBe('SPAN');
    expect(document.querySelector('img')).toBeNull();
  });

  it('shows a placeholder for a deck name that has no sprite (feedback 903)', () => {
    render(<Sprite name="Water Pride" />);
    fireEvent.error(screen.getByRole('img', { name: 'water-pride' }));

    expect(screen.getByRole('img', { name: 'water-pride' }).tagName).toBe('SPAN');
    expect(document.querySelector('img')).toBeNull();
  });

  it('remembers a missing sprite so other rows skip straight to the fallback', () => {
    const first = render(<SpriteFromUrl url={`${R2}golurk-mega.png`} />);
    fireEvent.error(screen.getByRole('img', { name: 'golurk-mega' }));
    first.unmount();

    render(<SpriteFromUrl url={`${R2}golurk-mega.png`} />);
    expect(screen.getByRole('img', { name: 'golurk-mega' })).toHaveAttribute('src', `${R2}golurk.png`);
  });

  it('keeps both sprites of a two-Pokémon deck when only one is missing', () => {
    render(<Sprite name="absol-mega-z,toxtricity" />);
    fireEvent.error(screen.getByRole('img', { name: 'absol-mega-z' }));

    expect(screen.getByRole('img', { name: 'absol-mega-z' })).toHaveAttribute('src', `${R2}absol.png`);
    expect(screen.getByRole('img', { name: 'toxtricity' })).toHaveAttribute('src', `${R2}toxtricity.png`);
  });
});
