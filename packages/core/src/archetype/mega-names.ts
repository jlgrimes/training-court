/**
 * Mega Pokémon are stored under Limitless's sprite names ("rayquaza-mega", "charizard-mega-x")
 * but always read the way the cards say it: "Mega Rayquaza", "Mega Charizard X".
 */

/** "rayquaza-mega" -> "mega-rayquaza", for showing and searching. Other names come back unchanged. */
export const megaFirst = (slug: string) => slug.replace(/^(.+)-mega(-[xyz])?$/, (_, base: string, form = '') => `mega-${base}${form}`);

/** The way back to the stored name: "mega-charizard-x" -> "charizard-mega-x". */
export const megaLast = (slug: string) => slug.replace(/^mega-(.+?)(-[xyz])?$/, (_, base: string, form = '') => `${base}-mega${form}`);
