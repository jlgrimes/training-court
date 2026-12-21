const customSpritePaths: Record<string, string> = {
  'crushing-hammer': '/assets/sprites/crushing-hammer.png',
};

const customSpriteUrls = Object.values(customSpritePaths);

export const isCustomSpriteUrl = (url: string) => customSpriteUrls.includes(url);

export const fetchLimitlessSprites = async (): Promise<string[]> => {
  try {
    const res = await fetch('/api/pokedex');
    const json = await res.json();

    if (json['code'] !== 200) return customSpriteUrls;
    const pokedex = json['pokedex'] as string[];
    // The API now includes custom sprites; keep this fallback without duplicating them.
    const extras = customSpriteUrls.filter((url) => !pokedex.includes(url));
    return [...pokedex, ...extras];
  } catch {
    return customSpriteUrls;
  }
};

// The computer I am running this off of doesn't have enough juice to set up VSCode. I am commenting out the line below which contains the hardcoded value https://limitlesstcg.s3.us-east-2.amazonaws.com
// https://limitlesstcg.s3.us-east-2.amazonaws.com was the original value. Not sure why it is not working now, but I receive a 403 Unauthorized when using it.
// Changing the hardcoded url to r2.limitlesstcg.net. We should look into becoming unreliant on limitless for these images.
//export const pkmnToImgSrc = (pkmn: string | null | undefined) => (pkmn) ? `https://limitlesstcg.s3.us-east-2.amazonaws.com/pokemon/gen9/${pkmn}.png` : undefined;
const LIMITLESS_SPRITE_BASE = 'https://r2.limitlesstcg.net/pokemon/gen9/';

export const pkmnToImgSrc = (pkmn: string | null | undefined) => {
  if (!pkmn) return undefined;

  const normalizedName = pkmn.toLowerCase().trim().replace(/\s+/g, '-');
  return customSpritePaths[normalizedName] ?? `${LIMITLESS_SPRITE_BASE}${normalizedName}.png`;
};

export const imgSrcToPkmnName = (src: string) => {
  const splitSrc = src.split('/');
  return splitSrc[splitSrc.length - 1].split('.png')[0]
}

// Limitless lists new Mega forms in its Pokédex (so the deck picker offers them) before it has a sprite for them:
// zeraora-mega, golurk-mega, absol-mega-z, ... return 404. The base form's sprite is the closest match.
const MEGA_SUFFIX = /-mega(?:-[xyz])?$/;

/**
 * The sprite to try when `url` fails to load, or undefined when there is nothing left to try
 * (SpriteFromUrl then shows a placeholder instead of a broken image).
 */
export const spriteFallbackUrl = (url: string): string | undefined => {
  if (!url.startsWith(LIMITLESS_SPRITE_BASE)) return undefined;

  const name = imgSrcToPkmnName(url);
  const baseForm = name.replace(MEGA_SUFFIX, '');
  if (!baseForm || baseForm === name) return undefined;

  return pkmnToImgSrc(baseForm);
};
