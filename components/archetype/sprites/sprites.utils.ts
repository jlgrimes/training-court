import { CUSTOM_SPRITE_PATHS, pokemonSpriteUrl } from '../../../packages/core/src/archetype/sprites';

export { spriteFallbackUrl } from '../../../packages/core/src/archetype/sprites';

const customSpriteUrls = Object.values(CUSTOM_SPRITE_PATHS);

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

export const pkmnToImgSrc = (pkmn: string | null | undefined) => (pkmn ? pokemonSpriteUrl(pkmn) : undefined);

export const imgSrcToPkmnName = (src: string) => {
  const splitSrc = src.split('/');
  return splitSrc[splitSrc.length - 1].split('.png')[0]
}
