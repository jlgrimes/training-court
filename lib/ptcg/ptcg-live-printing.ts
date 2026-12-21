// PTCG Live decklist set codes for cards our catalog files under another printing.
//
// The deckbuilder catalog (PTCG Live card data) lists the eight Mega Evolution
// basic Energy cards as "Mega Evolution" (MEG) 991-998. The printed cards, PTCG Live
// exports and Limitless lists use the Mega Evolution Energy set: MEE 1-8, in the
// same Grass, Fire, Water, Lightning, Psychic, Fighting, Darkness, Metal order.
const CATALOG_MEE_SET = 'MEG';
const PTCG_LIVE_MEE_SET = 'MEE';
const CATALOG_MEE_NUMBER = /^0*99([1-8])$/;
const PTCG_LIVE_MEE_NUMBER = /^0*([1-8])$/;

type Printing = { setCode: string; number: string };

/** Catalog printing -> the set code and number PTCG Live understands. */
export const toPtcgLivePrinting = (setCode: string, number: string): Printing => {
  const match = setCode.toUpperCase() === CATALOG_MEE_SET ? number.match(CATALOG_MEE_NUMBER) : null;
  return match ? { setCode: PTCG_LIVE_MEE_SET, number: match[1] } : { setCode, number };
};

/** PTCG Live printing -> the catalog printing, or null when they are the same. */
export const toCatalogPrinting = (setCode: string, number: string): Printing | null => {
  const match = setCode.toUpperCase() === PTCG_LIVE_MEE_SET ? number.match(PTCG_LIVE_MEE_NUMBER) : null;
  return match ? { setCode: CATALOG_MEE_SET, number: `99${match[1]}` } : null;
};
