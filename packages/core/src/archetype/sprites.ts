// Where a deck's Pokémon sprites come from.

const LIMITLESS_SPRITES = 'https://r2.limitlesstcg.net/pokemon/gen9/';

/** Sprites the website serves itself, as paths on trainingcourt.app. */
export const CUSTOM_SPRITE_PATHS: Readonly<Record<string, string>> = {
  'crushing-hammer': '/assets/sprites/crushing-hammer.png',
};

/** Sprite for a stored Pokémon name. Pass the website's address as `site` when its own paths need to be absolute. */
export function pokemonSpriteUrl(name: string, site = ''): string {
  const normalized = name.toLowerCase().trim().replace(/\s+/g, '-');
  const custom = CUSTOM_SPRITE_PATHS[normalized];
  return custom ? site + custom : `${LIMITLESS_SPRITES}${normalized}.png`;
}

// Limitless lists new Mega forms in its Pokédex (so the deck picker offers them) before it has a sprite for them:
// zeraora-mega, golurk-mega, absol-mega-z, ... return 404. The base form's sprite is the closest match.
const MEGA_SUFFIX = /-mega(?:-[xyz])?$/;

/** The sprite to try when `url` fails to load, or undefined when there is nothing left to try. */
export function spriteFallbackUrl(url: string): string | undefined {
  if (!url.startsWith(LIMITLESS_SPRITES)) return undefined;
  const name = url.slice(LIMITLESS_SPRITES.length).replace(/\.png$/, '');
  const base = name.replace(MEGA_SUFFIX, '');
  return base && base !== name ? pokemonSpriteUrl(base) : undefined;
}
