import { megaLast } from "./mega-names";
import { getIfLineCouldContainArchetype, Language } from "@/lib/i18n/battle-log";
import { getEnglishPokemon, getPokemonToFind } from "@/lib/i18n/pokemon";
import { hasLocalizedPokemonNames, toEnglishPokemonNames } from "@/lib/i18n/pokemon-names";

const pngMap = {
  'bloodmoon ursaluna': 'ursaluna-bloodmoon',
  'origin forme dialga': 'dialga-origin',
  'origin forme palkia': 'palkia-origin',
  'hisuian zoroark': 'zoroark-hisui',
  "n's zoroark": 'zoroark',
  'mega lopunny': 'lopunny-mega',
  'mega excadrill': 'excadrill-mega',
  'mega lucario': 'lucario-mega',
  'mega sharpedo': 'sharpedo-mega',
  'mega starmie': 'starmie-mega',
  'mega absol': 'absol-mega',
  "team rocket's mewtwo": 'mewtwo',
  'greninja ex': 'greninja',
  'mega greninja': 'greninja-mega',
  'mega chandelure': 'chandelure-mega',
  'mega kangaskhan': 'kangaskhan-mega',
  'mega manectric': 'manectric-mega',
  'mega venusaur': 'venusaur-mega',
  'mega diancie': 'diancie-mega',
  'mega darkrai': 'darkrai-mega',
  'mega rayquaza': 'rayquaza-mega'
};

/**
 * The stored form of a deck: lower-case slugs joined by commas ("greninja-mega,dudunsparce").
 * Decks typed by hand or saved from a display label ("Greninja Mega / Dudunsparce") are folded into
 * the same key so Stats merges them with the picked ones.
 */
export const normalizeArchetype = (deck: string | null | undefined): string =>
  (deck ?? '')
    .split(/[,/]/)
    .map((part) => megaLast(part.trim().toLowerCase().replace(/\s+/g, '-')))
    .filter(Boolean)
    .join(',');

// Pokemon that might not indicate exactly the archetype we can use to infer the archetype
const associatedPokemon = [{
  association: 'charmander',
  deck: 'charizard'
}, {
  association: 'dreepy',
  deck: 'dragapult'
}, {
  association: 'frigibax',
  deck: 'chien-pao'
}, {
  association: 'ralts',
  deck: 'gardevoir'
}, {
  association: 'shuppet',
  deck: 'banette'
}, {
  // Applin also evolves into Hydrapple, and Hydrapple decks run Meganium: Hydrapple names the deck when it's seen.
  association: 'hydrapple',
  deck: 'hydrapple'
}, {
  association: 'applin',
  deck: 'dipplin'
}, {
  association: 'joltik',
  deck: 'joltik'
}, {
  association: 'venonat',
  deck: 'venomoth'
},{
  association: 'impidimp',
  deck: 'grimmsnarl,froslass'
},{
  association: 'raging-bolt',
  deck: 'raging-bolt,ogerpon'
},{
  association: 'tarountula',
  deck: 'spidops,mewtwo'
},{
  association: 'cyndaquil',
  deck: 'typhlosion'
},{
  association: 'flareon',
  deck: 'flareon'
},{
  association: 'gimmeghoul',
  deck: 'gholdengo'
},{
  association: 'toedscool',
  deck: 'toedscruel'
},{
  association: 'zorua',
  deck: 'zoroark'
},{
  association: 'ceruledge',
  deck: 'ceruledge'
},{
  association: 'chansey',
  deck: 'blissey'
},{
  association: 'girafarig',
  deck: 'milotic,girafarig'
},{
  association: 'jellicent',
  deck: 'gardevoir,jellicent'
}]

// TODO: Fix false positive case - I think it's when you knock out opp Pokemon or something...
const isCardsMilled = (log: string[], currentIdx: number, playerName: string) => {
  if (currentIdx < 1) return false;

  return log[currentIdx - 1].includes(`${playerName} moved ${playerName}'s`) && log[currentIdx - 1].includes('cards to the discard pile') && log[currentIdx].includes('•');
}

const isNameChar = (char: string | undefined) => !!char && /[0-9A-Za-z\u00C0-\u024F]/.test(char);

/**
 * A line in lower case with the player's own name taken out, so a name like "Arceus90001" or
 * "SlowkingFan" is not read as their deck. Only stand-alone occurrences of the name are removed:
 * a player called "Mew" still shows Mewtwo.
 */
export const withoutPlayerName = (line: string, playerName: string) => {
  let text = line;
  let idx = playerName ? text.indexOf(playerName) : -1;
  while (idx >= 0) {
    const end = idx + playerName.length;
    const standalone = !isNameChar(text[idx - 1]) && !isNameChar(text[end]);
    if (standalone) text = `${text.slice(0, idx)} ${text.slice(end)}`;
    idx = text.indexOf(playerName, idx + 1);
  }
  return text.toLowerCase();
};

// Hyphens count as spaces when matching names: "Mega-Kangaskhan ex" (Spanish), "Mega Kangaskhan-ex" (Italian).
const dehyphenate = (text: string) => text.replace(/-/g, ' ');

export const determineArchetype = (log: string[], playerName: string, language: Language): string | undefined => {
  // French logs name cards in French: read them with English Pokémon names and match the English list.
  const nameLanguage: Language = hasLocalizedPokemonNames(language) ? 'en' : language;
  const drawnCardsLines = log
    .filter((line) => getIfLineCouldContainArchetype(line, playerName, language))
    .map((line) => toEnglishPokemonNames(withoutPlayerName(line, playerName), language));
  const searchLines = drawnCardsLines.map(dehyphenate);

  const pokemonToFind = getPokemonToFind(nameLanguage);
  const logHas = (needle: string) => searchLines.some((line) => line.includes(dehyphenate(needle.toLowerCase())));
  const partMatches = (part: string | readonly string[]) => (typeof part === 'string' ? logHas(part) : part.some(logHas));
  const partLabel = (part: string | readonly string[]) => (typeof part === 'string' ? part : part[0]);
  const matched = pokemonToFind.find((targetMon) => (Array.isArray(targetMon) ? targetMon : [targetMon]).every(partMatches));
  let archetype = typeof matched === 'string' || matched === undefined ? matched : matched.map(partLabel).join(',');

  const associatedArchetype = associatedPokemon.find((targetMon) => drawnCardsLines.some((drawnCards) => drawnCards.includes(targetMon.association.toLowerCase())))?.deck;
  if (associatedArchetype) archetype = associatedArchetype;

  const foundMapTypeIdx = archetype ? Object.keys(pngMap).findIndex(key => (key === archetype?.toLowerCase())) : -1;
  if ((foundMapTypeIdx !== undefined) && (foundMapTypeIdx >= 0)) {
    return Object.entries(pngMap)[foundMapTypeIdx][1]
  };

  return getEnglishPokemon(archetype, nameLanguage);
}