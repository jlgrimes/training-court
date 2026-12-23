import type { Language } from './battle-log';

/**
 * Official French Pokémon names (PokéAPI species names) for the Pokémon that name a deck
 * (getPokemonToFind and the archetype associations) and their evolution lines. French logs
 * print card names in French ("Méga-Élecsprint-ex", "Zoroark-ex de N"), so deck detection
 * reads them through this table. English → French; names that are the same in French are left out.
 */
export const FRENCH_POKEMON_NAMES: Readonly<Record<string, string>> = {
  'aegislash': 'exagide', 'applin': 'verpom', 'archaludon': 'pondralugon', 'arctibax': 'cryodo',
  'banette': 'branette', 'baxcalibur': 'glaivodo', 'bayleef': 'macronium', 'beedrill': 'dardargnan',
  'beheeyem': 'neitram', 'beldum': 'terhal', 'blissey': 'leuphorie', 'bounsweet': 'croquine',
  'budew': 'rozbouton', 'bulbasaur': 'bulbizarre', 'buneary': 'laporeille', 'ceruledge': 'malvalame',
  'chandelure': 'lugulabre', 'chansey': 'leveinard', 'charizard': 'dracaufeu', 'charmander': 'salamèche',
  'charmeleon': 'reptincel', 'chien-pao': 'baojian', 'chikorita': 'germignon', 'cinccino': 'pashmilla',
  'cinderace': 'pyrobut', 'clefable': 'mélodelfe', 'clefairy': 'mélofée', 'cleffa': 'mélo',
  'comfey': 'guérilande', 'conkeldurr': 'bétochef', 'crustle': 'crabaraque', 'cyndaquil': 'héricendre',
  'dhelmise': 'sinistrail', 'dipplin': 'pomdramour', 'doublade': 'dimoclès', 'dragapult': 'lanssorien',
  'drakloak': 'dispareptil', 'dreepy': 'fantyrm', 'drilbur': 'rototaupe', 'dudunsparce': 'deusolourdo',
  'dunsparce': 'insolourdo', 'duraludon': 'duralugon', 'dusclops': 'téraclope', 'dusknoir': 'noctunoir',
  'duskull': 'skelénox', 'dwebble': 'crabicoque', 'eelektrik': 'lampéroie', 'eelektross': 'ohmassacre',
  'eevee': 'évoli', 'electrike': 'dynavolt', 'elgyem': 'lewsor', 'espathra': 'cléopsytra',
  'excadrill': 'minotaupe', 'feebas': 'barpau', 'fezandipiti': 'favianos', 'flamigo': 'flamenroule',
  'flareon': 'pyroli', 'flittle': 'flotillon', 'flutter mane': 'flotte-mèche', 'frigibax': 'frigodo',
  'frillish': 'viskuse', 'froakie': 'grenousse', 'frogadier': 'croâporal', 'froslass': 'momartik',
  'gabite': 'carmache', 'galvantula': 'mygavolt', 'garchomp': 'carchacrok', 'gholdengo': 'gromago',
  'gible': 'griknot', 'gimmighoul': 'mordudor', 'glalie': 'oniglali', 'gouging fire': 'feu-perçant',
  'great tusk': 'fort-ivoire', 'greninja': 'amphinobi', 'grimmsnarl': 'angoliath', 'grubbin': 'larvibule',
  'gurdurr': 'ouvrifier', 'heracross': 'scarhino', 'honchkrow': 'corboss', 'honedge': 'monorpale',
  'horsea': 'hypotrempe', 'hydrapple': 'pomdorochi', 'impidimp': 'grimalin', 'incineroar': 'félinferno',
  'iron hands': 'paume-de-fer', 'iron thorns': 'épine-de-fer', 'iron valiant': 'garde-de-fer',
  'ivysaur': 'herbizarre', 'jellicent': 'moyade', 'joltik': 'statitik', 'kakuna': 'coconfort',
  'kangaskhan': 'kangourex', 'kingdra': 'hyporoi', 'klawf': 'craparoi', 'lampent': 'mélancolux',
  'litten': 'flamiaou', 'litwick': 'funécire', 'lopunny': 'lockpin', 'lunatone': 'séléroc',
  'mamoswine': 'mammochon', 'manectric': 'élecsprint', 'meganium': 'méganium', 'meowth': 'miaouss',
  'metagross': 'métalosse', 'metang': 'métang', 'milotic': 'milobellus', 'mimikyu': 'mimiqui',
  'minccino': 'chinchidou', 'morgrem': 'fourbelin', 'munchlax': 'goinfrex', 'munkidori': 'fortusimia',
  'murkrow': 'cornèbre', 'okidogi': 'félicanis', 'pecharunt': 'pêchaminus', 'phantump': 'brocélôme',
  'pidgeot': 'roucarnage', 'pidgeotto': 'roucoups', 'pidgey': 'roucool', 'pikipek': 'picassaut',
  'quilava': 'feurisson', 'raging bolt': 'ire-foudre', 'ralts': 'tarsal', 'roaring moon': 'rugit-lune',
  'seadra': 'hypocéan', 'shuppet': 'polichombr', 'slowking': 'roigada', 'sneasel': 'farfuret',
  'sneasler': 'farfurex', 'snorlax': 'ronflex', 'snorunt': 'stalgamin', 'solrock': 'solaroc',
  'spidops': 'filentrappe', 'starmie': 'staross', 'staryu': 'stari', 'steenee': 'candine',
  'talonflame': 'flambusard', 'tarountula': 'tissenboule', 'tatsugiri': 'nigirigon', 'timburr': 'charpenti',
  'tinkatink': 'forgerette', 'tinkaton': 'forgelina', 'tinkatuff': 'forgella', 'toedscool': 'terracool',
  'toedscruel': 'terracruel', 'torracat': 'matoufeu', 'toucannon': 'bazoucan', 'toxel': 'toxizap',
  'toxtricity': 'salarsen', 'trevenant': 'desséliande', 'trumbeak': 'piclairon', 'tsareena': 'sucreine',
  'tynamo': 'anchwatt', 'ursaluna': 'ursaking', 'venomoth': 'aéromite', 'venonat': 'mimitoss',
  'venusaur': 'florizarre', 'weedle': 'aspicot'
};

const isNameChar = '[\\p{L}\\p{N}]';
const word = (text: string) => new RegExp(`(?<!${isNameChar})${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!${isNameChar})`, 'gu');

// Card-name phrasing that differs beyond the species name. Order matters: before the species table.
const FRENCH_PHRASES: Array<[RegExp, string]> = [
  [/(?<![\p{L}\p{N}])méga[- ]/gu, 'mega '],
  [word('zoroark-ex de n'), "n's zoroark ex"],
  [word('zoroark de n'), "n's zoroark"],
  [word('mewtwo-ex de la team rocket'), "team rocket's mewtwo ex"],
  [word('zoroark de hisui'), 'hisuian zoroark'],
  [word('ursaking lune vermeille'), 'bloodmoon ursaluna'],
  [word('dialga forme originelle'), 'origin forme dialga'],
  [word('palkia forme originelle'), 'origin forme palkia'],
];
const FRENCH_SPECIES: Array<[RegExp, string]> = Object.entries(FRENCH_POKEMON_NAMES)
  .sort(([, a], [, b]) => b.length - a.length)
  .map(([english, french]) => [word(french), english]);

const LOCALIZED_NAMES: Partial<Record<Language, Array<[RegExp, string]>>> = {
  fr: [...FRENCH_PHRASES, ...FRENCH_SPECIES],
};

/** Whether deck detection reads this language's logs through English Pokémon names. */
export const hasLocalizedPokemonNames = (language: Language) => !!LOCALIZED_NAMES[language];

/** A lower-cased log line with its Pokémon names in English, so the English deck list matches it. */
export function toEnglishPokemonNames(line: string, language: Language): string {
  return (LOCALIZED_NAMES[language] ?? []).reduce((text, [pattern, english]) => text.replace(pattern, english), line);
}
